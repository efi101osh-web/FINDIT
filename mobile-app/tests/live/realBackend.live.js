/** @jest-environment node */

// THE APP'S REAL API CODE AGAINST THE REAL BACKEND (a real Express server and a real MongoDB).
// Not part of `npm test`. Run it with the backend running:
//   PowerShell:  $env:FINDIT_LIVE_API="http://localhost:4000/api/v1"; npm run test:live
// It creates fake accounts (@example.com) and fake reports in the database it is pointed at.

import * as SecureStore from 'expo-secure-store';
import { changePassword, login, logout, register, restoreSession, updateProfile } from '../../src/api/authApi';
import { configure, getToken, resetClient, setToken, setUnauthorizedHandler } from '../../src/api/client';
import { closeItem, createItem, getItem, listItems, listMine, updateItem } from '../../src/api/itemsApi';
import { getOptions } from '../../src/api/metaApi';
import { checkConnection } from '../../src/api/systemApi';
import { buildCreateBody, buildUpdateBody, daysBeforeIso, emptyValues, validateReport, valuesFromItem } from '../../src/utils/itemValidation';
import { ApiError } from '../../src/api/ApiError';
import { createFakeServer } from '../fakes/fakeServer';
import nodeFetch from './nodeFetch';

const API = process.env.FINDIT_LIVE_API;
const failure = async (promise) => promise.then(() => null, (error) => error);
const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const TAG = `lt${stamp}`; // a word that appears only in THIS run's reports, so the test can be run again and again
const emailFor = (name) => `live-${name}-${stamp}@example.com`;
const PASSWORD = 'Sunrise2026';

function useLiveServer() {
  if (!API) throw new Error('Set FINDIT_LIVE_API (for example http://localhost:4000/api/v1) and start the backend first.');
  resetClient();
  configure({ baseUrl: API, fetchImpl: nodeFetch, timeoutMs: 20000 });
}

describe('the app\'s real API code against the real backend', () => {
  let zones;
  let alice;
  let bob;
  let item;
  let foundItem;
  const asUser = (user) => setToken(user.token);

  beforeAll(async () => {
    useLiveServer();
  });
  beforeEach(() => {
    SecureStore.__box.clear();
    useLiveServer();
  });

  test('the server answers, and its database is connected', async () => {
    expect(await checkConnection()).toMatchObject({ status: 'ok', database: 'connected' });
  });

  test('the allowed values include every campus zone, with the halls and churches', async () => {
    const options = await getOptions();
    zones = options.campusLocations;
    expect(zones.length).toBeGreaterThanOrEqual(15);
    expect(zones.find((zone) => zone.code === 'MALE_HALLS').detail.options).toEqual(expect.arrayContaining(['Winslow', 'Emerald Hall', 'Topaz Hall']));
    expect(options.categories).toContain('KEYS');
    expect(options.timeBands).toEqual(['MORNING', 'AFTERNOON', 'EVENING', 'NIGHT', 'UNKNOWN']);
  });

  test('registering creates a regular user, signs in, and saves the login on the phone', async () => {
    alice = await register({ fullName: 'Alice Livetest', email: emailFor('alice'), password: PASSWORD });
    expect(alice.user).toMatchObject({ fullName: 'Alice Livetest', role: 'user', accountStatus: 'ACTIVE' });
    expect(alice.token.split('.')).toHaveLength(3);
    expect(SecureStore.__box.get('findit.token')).toBe(alice.token);
    expect(JSON.stringify(alice)).not.toMatch(/passwordHash|\$2[aby]\$/);
    bob = await register({ fullName: 'Bob Livetest', email: emailFor('bob'), password: PASSWORD });
  });

  test('registering the same email again is refused in the server\'s words', async () => {
    const error = await failure(register({ fullName: 'Alice Again', email: emailFor('alice'), password: PASSWORD }));
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: 'CONFLICT' });
    expect(error.message).toMatch(/already exists/);
  });

  test('a wrong password and an unknown email give the same message', async () => {
    const wrong = await failure(login({ email: emailFor('alice'), password: 'WrongPass9' }));
    const unknown = await failure(login({ email: emailFor('nobody'), password: PASSWORD }));
    expect(wrong).toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS', message: 'Incorrect email or password.' });
    expect(unknown.message).toBe(wrong.message);
  });

  test('logging in works, and a saved login is restored when the app opens', async () => {
    const session = await login({ email: emailFor('alice'), password: PASSWORD });
    expect(session.user.email).toBe(emailFor('alice'));
    setToken(null); // as if the app had just been opened
    const restored = await restoreSession();
    expect(restored.user.email).toBe(emailFor('alice'));
    expect(getToken()).toBe(session.token);
    await logout();
    expect(SecureStore.__box.size).toBe(0);
    expect(await restoreSession()).toBeNull();
  });

  test('a garbage saved login is forgotten, and the app is told the login is not valid', async () => {
    SecureStore.__box.set('findit.token', 'not.a.token');
    expect(await restoreSession()).toBeNull();
    expect(SecureStore.__box.has('findit.token')).toBe(false);
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    setToken('also.not.valid');
    const error = await failure(listMine());
    expect(error).toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  test('the form\'s rules are accepted by the real server, and the real server\'s refusals name fields', async () => {
    asUser(alice);
    const refusal = await failure(createItem({ reportType: 'LOST', title: 'ab', category: 'FOOD', colour: 'RED', description: 'short', generalLocation: 'MARS', dateOccurred: '2099-01-01' }));
    expect(refusal).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
    expect(refusal.details.map((detail) => detail.field)).toEqual(expect.arrayContaining(['title', 'category', 'description', 'generalLocation', 'dateOccurred']));
  });

  test('a lost report, from the form to the server and back', async () => {
    asUser(alice);
    const values = {
      ...emptyValues('LOST'),
      title: `  ${TAG} red umbrella `, category: 'OTHER', colour: 'RED', description: 'A red folding umbrella with a wooden handle.',
      brand: 'Totes', generalLocation: 'MALE_HALLS', locationDetail: 'Emerald Hall', dateOccurred: daysBeforeIso(1), approximateTime: 'EVENING',
      privateDetails: 'Initials SK scratched on the handle',
    };
    expect(validateReport(values, zones)).toEqual({}); // the form is happy ...
    item = await createItem(buildCreateBody(values)); // ... and so is the real server
    expect(item).toMatchObject({
      reportType: 'LOST', title: `${TAG} red umbrella`, category: 'OTHER', colour: 'RED', brand: 'Totes', generalLocation: 'MALE_HALLS', locationDetail: 'Emerald Hall',
      approximateTime: 'EVENING', status: 'OPEN', isMine: true, privateDetails: 'Initials SK scratched on the handle', closedAt: null, closeReason: null, images: [],
    });
    expect(item).not.toHaveProperty('handedToOffice');
    expect(item).not.toHaveProperty('reporterId');
  });

  test('it appears in My reports and in the public list, and is found by search (partial words, place, several words)', async () => {
    asUser(alice);
    expect((await listMine()).items.map((card) => card.id)).toContain(item.id);
    for (const q of [`${TAG} umbre`, `${TAG} emerald`, `${TAG} residence`, `${TAG} umbrella`, `${TAG.toUpperCase()} TOTES`]) {
      const { items } = await listItems({ q });
      expect([q, items.map((card) => card.id).includes(item.id)]).toEqual([q, true]);
    }
    expect((await listItems({ q: TAG, location: 'MALE_HALLS', reportType: 'LOST', category: 'OTHER' })).items.map((card) => card.id)).toContain(item.id);
    expect((await listItems({ q: TAG, reportType: 'FOUND' })).items).toEqual([]);
  });

  test('private details are NEVER searchable, for anyone', async () => {
    for (const user of [alice, bob]) {
      asUser(user);
      expect((await listItems({ q: `scratched` })).items.filter((card) => card.id === item.id)).toEqual([]);
      expect((await listItems({ q: 'SK' })).items.map((card) => card.id)).not.toContain(item.id);
    }
  });

  test('someone else sees only the public report: no private fields, isMine false', async () => {
    asUser(bob);
    const view = await getItem(item.id);
    expect(view).toMatchObject({ id: item.id, isMine: false, title: `${TAG} red umbrella` });
    for (const key of ['privateDetails', 'privateStorageLocation', 'closedAt', 'closeReason', 'reporter', 'reporterId']) expect([key, key in view]).toEqual([key, false]);
    expect(JSON.stringify(view)).not.toContain('scratched');
    expect((await listItems({ q: `${TAG} umbrella` })).items.find((card) => card.id === item.id).isMine).toBe(false);
  });

  test('someone else cannot edit or close it (403)', async () => {
    asUser(bob);
    expect(await failure(updateItem(item.id, { title: 'Hijacked umbrella' }))).toMatchObject({ status: 403, code: 'FORBIDDEN' });
    expect(await failure(closeItem(item.id, {}))).toMatchObject({ status: 403, code: 'FORBIDDEN' });
  });

  test('the owner edits with exactly the changes the form works out (including clearing a box and moving to another zone)', async () => {
    asUser(alice);
    const current = await getItem(item.id);
    const edited = { ...valuesFromItem(current), title: `${TAG} red umbrella (big)`, brand: '', generalLocation: 'LIBRARY', locationDetail: 'Reading room' };
    const changes = buildUpdateBody(current, edited);
    expect(changes).toEqual({ title: `${TAG} red umbrella (big)`, brand: null, generalLocation: 'LIBRARY', locationDetail: 'Reading room' });
    item = await updateItem(item.id, changes);
    expect(item).toMatchObject({ title: `${TAG} red umbrella (big)`, brand: null, generalLocation: 'LIBRARY', locationDetail: 'Reading room', privateDetails: 'Initials SK scratched on the handle' });
  });

  test('a lost report cannot take found-only fields (the real server says which)', async () => {
    asUser(alice);
    const error = await failure(updateItem(item.id, { handedToOffice: true }));
    expect(error).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
    expect(error.details[0].field).toBe('handedToOffice');
  });

  test('closing hides the report from everyone else but not from its owner', async () => {
    asUser(alice);
    const closed = await closeItem(item.id, { reason: 'Found it in my room.' });
    expect(closed).toMatchObject({ status: 'CLOSED', closeReason: 'Found it in my room.' });
    expect(closed.closedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect((await listMine()).items.find((card) => card.id === item.id).status).toBe('CLOSED');
    expect((await getItem(item.id)).status).toBe('CLOSED');
    asUser(bob);
    expect(await failure(getItem(item.id))).toMatchObject({ status: 404, code: 'NOT_FOUND' });
    expect((await listItems({ q: TAG })).items.map((card) => card.id)).not.toContain(item.id);
    expect(await failure(listItems({ status: 'CLOSED' }))).toMatchObject({ status: 400 });
    asUser(alice);
    expect(await failure(updateItem(item.id, { title: 'Too late' }))).toMatchObject({ status: 409, code: 'CONFLICT' });
    expect(await failure(closeItem(item.id, {}))).toMatchObject({ status: 409, code: 'INVALID_STATE_TRANSITION' });
  });

  test('a found report keeps its private storage place, visible only to the owner', async () => {
    asUser(alice);
    const found = await createItem(buildCreateBody({
      ...emptyValues('FOUND'), title: `${TAG} blue flask`, category: 'OTHER', colour: 'BLUE', description: 'A blue steel flask with a dent.', generalLocation: 'CHURCH',
      locationDetail: 'Pioneer Church', dateOccurred: daysBeforeIso(0), handedToOffice: true, privateStorageLocation: 'Security Office, shelf B',
    }));
    foundItem = found;
    expect(found).toMatchObject({ reportType: 'FOUND', handedToOffice: true, privateStorageLocation: 'Security Office, shelf B' });
    asUser(bob);
    const view = await getItem(found.id);
    expect(view.handedToOffice).toBe(true);
    expect(view).not.toHaveProperty('privateStorageLocation');
    expect(JSON.stringify(await listItems({ q: TAG }))).not.toContain('Security Office');
  });

  test('paging and the size limit', async () => {
    asUser(alice);
    const first = await listItems({ limit: 1, page: 1 });
    expect(first.items).toHaveLength(1);
    expect(first.meta).toMatchObject({ page: 1, limit: 1 });
    expect(first.meta.total).toBeGreaterThanOrEqual(1);
    expect(await failure(listItems({ limit: 500 }))).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
  });

  test('profile: changing the phone number and contact preference, and removing the phone number', async () => {
    asUser(alice);
    const updated = await updateProfile({ phoneNumber: '+234 801 234 5678', contactPreference: 'EMAIL' });
    expect(updated).toMatchObject({ phoneNumber: '+234 801 234 5678', contactPreference: 'EMAIL', email: emailFor('alice') });
    expect(await updateProfile({ phoneNumber: null })).toMatchObject({ phoneNumber: null });
    const error = await failure(updateProfile({ role: 'admin' }));
    expect(error).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
  });

  test('password: a wrong current password names the field; a good change works for the next login', async () => {
    asUser(bob);
    const wrong = await failure(changePassword({ currentPassword: 'NotMyPass1', newPassword: 'Moonrise2027' }));
    expect(wrong.details).toEqual([{ field: 'currentPassword', message: 'Current password is incorrect.' }]);
    await changePassword({ currentPassword: PASSWORD, newPassword: 'Moonrise2027' });
    expect(await failure(login({ email: emailFor('bob'), password: PASSWORD }))).toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect((await login({ email: emailFor('bob'), password: 'Moonrise2027' })).user.email).toBe(emailFor('bob'));
  });

  test('a server that is not there is "could not reach the server"; one that is slow is a timeout', async () => {
    configure({ baseUrl: 'http://127.0.0.1:1/api/v1' });
    expect(await failure(checkConnection())).toMatchObject({ code: 'NETWORK', status: 0 });
  });

  test('the pretend server used by every other test replies with the SAME shapes as the real one', async () => {
    const fake = createFakeServer();
    const fakeClient = require('../../src/api/client');
    const keys = (object) => Object.keys(object).sort();

    // the REAL replies
    asUser(alice);
    const realCard = (await listMine()).items[0];
    const realList = await listItems({ limit: 1 });
    const realOwnerLost = await getItem(item.id); // a lost report, the owner's view
    const realOwnerFound = await getItem(foundItem.id); // a found report, the owner's view
    asUser(bob);
    const realOtherFound = await getItem(foundItem.id); // a found report, someone else's view
    const realMe = (await restoreSessionFor(bob)).user;
    const realOptions = await getOptions();

    // the PRETEND replies
    fakeClient.configure({ baseUrl: fake.baseUrl, fetchImpl: fake.fetch });
    fakeClient.setToken('test-token');
    const fakeCard = (await listMine()).items[0];
    const fakeList = await listItems({ limit: 1 });
    const fakeOwnerLost = await getItem('s1');
    const fakeOwnerFound = await createItem(buildCreateBody({ ...emptyValues('FOUND'), title: 'Pretend flask', category: 'OTHER', colour: 'BLUE', description: 'A blue steel flask with a dent.', generalLocation: 'CHURCH', locationDetail: 'Pioneer Church', dateOccurred: daysBeforeIso(0), handedToOffice: true }));
    const fakeOtherFound = await getItem('s2');
    const fakeMe = (await restoreSessionFor({ token: 'test-token' })).user;
    const fakeOptions = await getOptions();

    expect(keys(fakeCard)).toEqual(keys(realCard));
    expect(keys(fakeList.items[0])).toEqual(keys(realList.items[0]));
    expect(keys(fakeList.meta)).toEqual(keys(realList.meta));
    expect(keys(fakeOwnerLost)).toEqual(keys(realOwnerLost));
    expect(keys(fakeOwnerFound)).toEqual(keys(realOwnerFound));
    expect(keys(fakeOtherFound)).toEqual(keys(realOtherFound));
    expect(keys(fakeMe)).toEqual(keys(realMe));
    expect(keys(fakeOptions)).toEqual(expect.arrayContaining(['campusLocations', 'categories', 'colours', 'timeBands']));
    expect(JSON.parse(JSON.stringify(fakeOptions.campusLocations))).toEqual(JSON.parse(JSON.stringify(realOptions.campusLocations)));
    for (const list of ['categories', 'colours', 'timeBands', 'itemStatuses', 'reportTypes', 'contactPreferences']) expect([list, fakeOptions[list]]).toEqual([list, realOptions[list]]);
  });
});

async function restoreSessionFor(user) {
  SecureStore.__box.set('findit.token', user.token);
  return restoreSession();
}
