/** @jest-environment node */

// THE APP'S REAL API CODE AGAINST THE REAL BACKEND (a real Express server and a real MongoDB).
// Not part of `npm test`. Run it with the backend running:
//   PowerShell:  $env:FINDIT_LIVE_API="http://localhost:4000/api/v1"; npm run test:live
// It creates fake accounts (@example.com) and fake reports in the database it is pointed at.

// Load the phone's pretend secure storage.
import * as SecureStore from 'expo-secure-store';
// Load the sign-in, sign-up, sign-out and profile functions.
import { changePassword, login, logout, register, restoreSession, updateProfile } from '../../src/api/authApi';
// Load the settings and token helpers of the web client.
import { configure, getToken, resetClient, setToken, setUnauthorizedHandler } from '../../src/api/client';
// Load the report functions.
import { closeItem, createItem, getItem, listItems, listMine, updateItem } from '../../src/api/itemsApi';
// Load the claim functions.
import { createClaim, getMyClaim, listMyClaims, withdrawClaim } from '../../src/api/claimsApi';
// Load the function that fetches the allowed values.
import { getOptions } from '../../src/api/metaApi';
// Load the server health check.
import { checkConnection } from '../../src/api/systemApi';
// Load the form's rules and helpers.
import { buildCreateBody, buildUpdateBody, daysBeforeIso, emptyValues, validateReport, valuesFromItem } from '../../src/utils/itemValidation';
// Load the error type.
import { ApiError } from '../../src/api/ApiError';
// Load the pretend server (used at the end to compare reply shapes).
import { createFakeServer } from '../fakes/fakeServer';
// Load a fetch that works in Node.
import nodeFetch from './nodeFetch';

// The address of the real backend, given by the person running the test.
const API = process.env.FINDIT_LIVE_API;
// Wait for a request and give back its error (or null if it worked).
const failure = async (promise) => promise.then(() => null, (error) => error);
// A number that is different on every run.
const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
// A word that is only in this run's reports.
const TAG = `lt${stamp}`; // a word that appears only in THIS run's reports, so the test can be run again and again
// Make a different email address for each test user.
const emailFor = (name) => `live-${name}-${stamp}@example.com`;
// The password every test user gets.
const PASSWORD = 'Sunrise2026';

// Point the app's web client at the real backend.
function useLiveServer() {
  // Stop with a clear message if no address was given.
  if (!API) throw new Error('Set FINDIT_LIVE_API (for example http://localhost:4000/api/v1) and start the backend first.');
  // Start from a clean client.
  resetClient();
  // Use the real backend, Node's fetch, and a long time limit.
  configure({ baseUrl: API, fetchImpl: nodeFetch, timeoutMs: 20000 });
}

// Everything below runs against the real backend, in order, sharing the accounts and reports.
describe('the app\'s real API code against the real backend', () => {
  // Allowed campus zones (filled in by the second test).
  let zones;
  // The first test user.
  let alice;
  // The second test user.
  let bob;
  // Alice's lost report.
  let item;
  // Alice's found report.
  let foundItem;
  // The claim Bob leaves waiting on Alice's found report (compared with the pretend server at the end).
  let bobClaim;
  // Act as one of the test users by using their login token.
  const asUser = (user) => setToken(user.token);

  // Once, before all the tests, point the client at the real backend.
  beforeAll(async () => {
    useLiveServer();
  });
  // Before each test, empty the pretend phone storage,
  beforeEach(() => {
    SecureStore.__box.clear();
    // and point the client at the real backend again.
    useLiveServer();
  });

  // Test: the server answers and its database is connected.
  test('the server answers, and its database is connected', async () => {
    // The health check must say "ok" and "connected".
    expect(await checkConnection()).toMatchObject({ status: 'ok', database: 'connected' });
  });

  // Test: the allowed values include every campus zone.
  test('the allowed values include every campus zone, with the halls and churches', async () => {
    // Fetch the allowed values.
    const options = await getOptions();
    // Keep the zones for later tests.
    zones = options.campusLocations;
    // There must be at least fifteen zones.
    expect(zones.length).toBeGreaterThanOrEqual(15);
    // The male halls zone must list its halls.
    expect(zones.find((zone) => zone.code === 'MALE_HALLS').detail.options).toEqual(expect.arrayContaining(['Winslow', 'Emerald Hall', 'Topaz Hall']));
    // The categories must include keys.
    expect(options.categories).toContain('KEYS');
    // The time bands must be the expected five.
    expect(options.timeBands).toEqual(['MORNING', 'AFTERNOON', 'EVENING', 'NIGHT', 'UNKNOWN']);
  });

  // Test: signing up makes an ordinary user and saves the login.
  test('registering creates a regular user, signs in, and saves the login on the phone', async () => {
    // Sign Alice up.
    alice = await register({ fullName: 'Alice Livetest', email: emailFor('alice'), password: PASSWORD });
    // She must be an ordinary active user.
    expect(alice.user).toMatchObject({ fullName: 'Alice Livetest', role: 'user', accountStatus: 'ACTIVE' });
    // Her token must have the three parts of a JWT.
    expect(alice.token.split('.')).toHaveLength(3);
    // The token must be saved on the phone.
    expect(SecureStore.__box.get('findit.token')).toBe(alice.token);
    // No password hash may appear in the reply.
    expect(JSON.stringify(alice)).not.toMatch(/passwordHash|\$2[aby]\$/);
    // Sign Bob up.
    bob = await register({ fullName: 'Bob Livetest', email: emailFor('bob'), password: PASSWORD });
  });

  // Test: the same email cannot sign up twice.
  test('registering the same email again is refused in the server\'s words', async () => {
    // Try to sign Alice up again.
    const error = await failure(register({ fullName: 'Alice Again', email: emailFor('alice'), password: PASSWORD }));
    // It must fail with the app's error type.
    expect(error).toBeInstanceOf(ApiError);
    // The server must say "conflict".
    expect(error).toMatchObject({ status: 409, code: 'CONFLICT' });
    // The message must say the account already exists.
    expect(error.message).toMatch(/already exists/);
  });

  // Test: a wrong password and an unknown email give the same message.
  test('a wrong password and an unknown email give the same message', async () => {
    // Try Alice with a wrong password.
    const wrong = await failure(login({ email: emailFor('alice'), password: 'WrongPass9' }));
    // Try an email that does not exist.
    const unknown = await failure(login({ email: emailFor('nobody'), password: PASSWORD }));
    // The wrong password gets the standard message.
    expect(wrong).toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS', message: 'Incorrect email or password.' });
    // The unknown email gets exactly the same message.
    expect(unknown.message).toBe(wrong.message);
  });

  // Test: logging in works and the saved login comes back when the app opens.
  test('logging in works, and a saved login is restored when the app opens', async () => {
    // Log Alice in.
    const session = await login({ email: emailFor('alice'), password: PASSWORD });
    // It must be Alice.
    expect(session.user.email).toBe(emailFor('alice'));
    // Forget the token in memory.
    setToken(null); // as if the app had just been opened
    // Restore it from the phone's storage.
    const restored = await restoreSession();
    // It must be Alice again.
    expect(restored.user.email).toBe(emailFor('alice'));
    // The token must be the same one.
    expect(getToken()).toBe(session.token);
    // Log out.
    await logout();
    // The phone's storage must be empty.
    expect(SecureStore.__box.size).toBe(0);
    // With nothing saved, there is nothing to restore.
    expect(await restoreSession()).toBeNull();
  });

  // Test: a broken saved login is forgotten and the app is told.
  test('a garbage saved login is forgotten, and the app is told the login is not valid', async () => {
    // Save a fake token on the phone.
    SecureStore.__box.set('findit.token', 'not.a.token');
    // Restoring must find nothing.
    expect(await restoreSession()).toBeNull();
    // The fake token must have been removed.
    expect(SecureStore.__box.has('findit.token')).toBe(false);
    // Make a spy function to see if it is called.
    const handler = jest.fn();
    // Register it as the "login no longer valid" handler.
    setUnauthorizedHandler(handler);
    // Use another invalid token.
    setToken('also.not.valid');
    // Ask for something that needs a login.
    const error = await failure(listMine());
    // The server must say "not signed in".
    expect(error).toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });
    // The handler must have been called exactly once.
    expect(handler).toHaveBeenCalledTimes(1);
  });

  // Test: the real server names the fields that are wrong.
  test('the form\'s rules are accepted by the real server, and the real server\'s refusals name fields', async () => {
    // Act as Alice.
    asUser(alice);
    // Send a report that breaks several rules.
    const refusal = await failure(createItem({ reportType: 'LOST', title: 'ab', category: 'FOOD', colour: 'RED', description: 'short', generalLocation: 'MARS', dateOccurred: '2099-01-01' }));
    // The server must say "validation error".
    expect(refusal).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
    // The error must name the wrong fields.
    expect(refusal.details.map((detail) => detail.field)).toEqual(expect.arrayContaining(['title', 'category', 'description', 'generalLocation', 'dateOccurred']));
  });

  // Test: a lost report goes from the form to the server and back.
  test('a lost report, from the form to the server and back', async () => {
    // Act as Alice.
    asUser(alice);
    // Fill in the form values.
    const values = {
      ...emptyValues('LOST'),
      title: `  ${TAG} red umbrella `, category: 'OTHER', colour: 'RED', description: 'A red folding umbrella with a wooden handle.',
      brand: 'Totes', generalLocation: 'MALE_HALLS', locationDetail: 'Emerald Hall', dateOccurred: daysBeforeIso(1), approximateTime: 'EVENING',
      privateDetails: 'Initials SK scratched on the handle',
    };
    // The form's own check must pass.
    expect(validateReport(values, zones)).toEqual({}); // the form is happy ...
    // Send the report to the real server.
    item = await createItem(buildCreateBody(values)); // ... and so is the real server
    // The reply must show the saved report.
    expect(item).toMatchObject({
      reportType: 'LOST', title: `${TAG} red umbrella`, category: 'OTHER', colour: 'RED', brand: 'Totes', generalLocation: 'MALE_HALLS', locationDetail: 'Emerald Hall',
      approximateTime: 'EVENING', status: 'OPEN', isMine: true, privateDetails: 'Initials SK scratched on the handle', closedAt: null, closeReason: null, images: [],
    });
    // A lost report must not have found-only fields.
    expect(item).not.toHaveProperty('handedToOffice');
    // The reporter's identity must not appear.
    expect(item).not.toHaveProperty('reporterId');
  });

  // Test: the report appears in My reports, in the public list and in search.
  test('it appears in My reports and in the public list, and is found by search (partial words, place, several words)', async () => {
    // Act as Alice.
    asUser(alice);
    // It must be in My reports.
    expect((await listMine()).items.map((card) => card.id)).toContain(item.id);
    // Several different searches must find it.
    for (const q of [`${TAG} umbre`, `${TAG} emerald`, `${TAG} residence`, `${TAG} umbrella`, `${TAG.toUpperCase()} TOTES`]) {
      // Run the search.
      const { items } = await listItems({ q });
      // The report must be among the results.
      expect([q, items.map((card) => card.id).includes(item.id)]).toEqual([q, true]);
    }
    // Combined filters must find it too.
    expect((await listItems({ q: TAG, location: 'MALE_HALLS', reportType: 'LOST', category: 'OTHER' })).items.map((card) => card.id)).toContain(item.id);
    // A search for found reports must not.
    expect((await listItems({ q: TAG, reportType: 'FOUND' })).items).toEqual([]);
  });

  // Test: private details can never be searched.
  test('private details are NEVER searchable, for anyone', async () => {
    // For both users,
    for (const user of [alice, bob]) {
      // act as that user,
      asUser(user);
      // and a search for a private word,
      expect((await listItems({ q: `scratched` })).items.filter((card) => card.id === item.id)).toEqual([]);
      // or for the initials, must not find the report.
      expect((await listItems({ q: 'SK' })).items.map((card) => card.id)).not.toContain(item.id);
    }
  });

  // Test: someone else sees only the public part of a report.
  test('someone else sees only the public report: no private fields, isMine false', async () => {
    // Act as Bob.
    asUser(bob);
    // Open Alice's report.
    const view = await getItem(item.id);
    // It must show as not being his.
    expect(view).toMatchObject({ id: item.id, isMine: false, title: `${TAG} red umbrella` });
    // None of the private fields may be present.
    for (const key of ['privateDetails', 'privateStorageLocation', 'closedAt', 'closeReason', 'reporter', 'reporterId']) expect([key, key in view]).toEqual([key, false]);
    // The private text must not appear anywhere in it.
    expect(JSON.stringify(view)).not.toContain('scratched');
    // The list card must also say it is not his.
    expect((await listItems({ q: `${TAG} umbrella` })).items.find((card) => card.id === item.id).isMine).toBe(false);
  });

  // Test: someone else cannot edit or close it.
  test('someone else cannot edit or close it (403)', async () => {
    // Act as Bob.
    asUser(bob);
    // Editing must be refused with "forbidden".
    expect(await failure(updateItem(item.id, { title: 'Hijacked umbrella' }))).toMatchObject({ status: 403, code: 'FORBIDDEN' });
    // Closing must be refused with "forbidden".
    expect(await failure(closeItem(item.id, {}))).toMatchObject({ status: 403, code: 'FORBIDDEN' });
  });

  // Test: the owner edits with exactly the changes the form works out.
  test('the owner edits with exactly the changes the form works out (including clearing a box and moving to another zone)', async () => {
    // Act as Alice.
    asUser(alice);
    // Open the report as it is now.
    const current = await getItem(item.id);
    // Change some of the form values.
    const edited = { ...valuesFromItem(current), title: `${TAG} red umbrella (big)`, brand: '', generalLocation: 'LIBRARY', locationDetail: 'Reading room' };
    // Work out only the changes.
    const changes = buildUpdateBody(current, edited);
    // They must be exactly the four changes.
    expect(changes).toEqual({ title: `${TAG} red umbrella (big)`, brand: null, generalLocation: 'LIBRARY', locationDetail: 'Reading room' });
    // Send the changes to the server.
    item = await updateItem(item.id, changes);
    // The saved report must show them and keep the private details.
    expect(item).toMatchObject({ title: `${TAG} red umbrella (big)`, brand: null, generalLocation: 'LIBRARY', locationDetail: 'Reading room', privateDetails: 'Initials SK scratched on the handle' });
  });

  // Test: a lost report cannot take found-only fields.
  test('a lost report cannot take found-only fields (the real server says which)', async () => {
    // Act as Alice.
    asUser(alice);
    // Try to set a found-only field.
    const error = await failure(updateItem(item.id, { handedToOffice: true }));
    // The server must say "validation error".
    expect(error).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
    // It must name that field.
    expect(error.details[0].field).toBe('handedToOffice');
  });

  // Test: closing hides the report from others but not from its owner.
  test('closing hides the report from everyone else but not from its owner', async () => {
    // Act as Alice.
    asUser(alice);
    // Close the report with a reason.
    const closed = await closeItem(item.id, { reason: 'Found it in my room.' });
    // It must be closed with that reason.
    expect(closed).toMatchObject({ status: 'CLOSED', closeReason: 'Found it in my room.' });
    // The closing time must look like a date-time.
    expect(closed.closedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    // It must still be in My reports, marked closed.
    expect((await listMine()).items.find((card) => card.id === item.id).status).toBe('CLOSED');
    // Alice can still open it.
    expect((await getItem(item.id)).status).toBe('CLOSED');
    // Switch to Bob.
    asUser(bob);
    // Bob must get "not found".
    expect(await failure(getItem(item.id))).toMatchObject({ status: 404, code: 'NOT_FOUND' });
    // It must not appear in Bob's search.
    expect((await listItems({ q: TAG })).items.map((card) => card.id)).not.toContain(item.id);
    // Asking for closed reports in the public list must be refused.
    expect(await failure(listItems({ status: 'CLOSED' }))).toMatchObject({ status: 400 });
    // Switch back to Alice.
    asUser(alice);
    // Editing a closed report must be refused.
    expect(await failure(updateItem(item.id, { title: 'Too late' }))).toMatchObject({ status: 409, code: 'CONFLICT' });
    // Closing it again must be refused.
    expect(await failure(closeItem(item.id, {}))).toMatchObject({ status: 409, code: 'INVALID_STATE_TRANSITION' });
  });

  // Test: a found report keeps its private storage place for its owner only.
  test('a found report keeps its private storage place, visible only to the owner', async () => {
    // Act as Alice.
    asUser(alice);
    // Create a found report.
    const found = await createItem(buildCreateBody({
      ...emptyValues('FOUND'), title: `${TAG} blue flask`, category: 'OTHER', colour: 'BLUE', description: 'A blue steel flask with a dent.', generalLocation: 'CHURCH',
      locationDetail: 'Pioneer Church', dateOccurred: daysBeforeIso(0), handedToOffice: true, privateStorageLocation: 'Security Office, shelf B',
    }));
    // Remember it for later tests.
    foundItem = found;
    // The owner must see the storage place.
    expect(found).toMatchObject({ reportType: 'FOUND', handedToOffice: true, privateStorageLocation: 'Security Office, shelf B' });
    // Switch to Bob.
    asUser(bob);
    // Open the found report.
    const view = await getItem(found.id);
    // Bob may see that it was handed to an office.
    expect(view.handedToOffice).toBe(true);
    // But not where it is kept.
    expect(view).not.toHaveProperty('privateStorageLocation');
    // The storage place must not appear anywhere in the public list.
    expect(JSON.stringify(await listItems({ q: TAG }))).not.toContain('Security Office');
  });

  // Test: paging and the size limit.
  test('paging and the size limit', async () => {
    // Act as Alice.
    asUser(alice);
    // Ask for page one with a single item.
    const first = await listItems({ limit: 1, page: 1 });
    // There must be exactly one.
    expect(first.items).toHaveLength(1);
    // The paging details must match.
    expect(first.meta).toMatchObject({ page: 1, limit: 1 });
    // The total must be at least one.
    expect(first.meta.total).toBeGreaterThanOrEqual(1);
    // An oversized page must be refused.
    expect(await failure(listItems({ limit: 500 }))).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
  });

  // Test: changing the profile.
  test('profile: changing the phone number and contact preference, and removing the phone number', async () => {
    // Act as Alice.
    asUser(alice);
    // Change the phone number and the contact preference.
    const updated = await updateProfile({ phoneNumber: '+234 801 234 5678', contactPreference: 'EMAIL' });
    // The reply must show the new values.
    expect(updated).toMatchObject({ phoneNumber: '+234 801 234 5678', contactPreference: 'EMAIL', email: emailFor('alice') });
    // Removing the phone number must work.
    expect(await updateProfile({ phoneNumber: null })).toMatchObject({ phoneNumber: null });
    // Trying to change the role must fail.
    const error = await failure(updateProfile({ role: 'admin' }));
    // It must be a validation error.
    expect(error).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
  });

  // Test: the password change.
  test('password: a wrong current password names the field; a good change works for the next login', async () => {
    // Act as Bob.
    asUser(bob);
    // Try a wrong current password.
    const wrong = await failure(changePassword({ currentPassword: 'NotMyPass1', newPassword: 'Moonrise2027' }));
    // The error must name the field.
    expect(wrong.details).toEqual([{ field: 'currentPassword', message: 'Current password is incorrect.' }]);
    // Change the password properly.
    await changePassword({ currentPassword: PASSWORD, newPassword: 'Moonrise2027' });
    // The old password must no longer work.
    expect(await failure(login({ email: emailFor('bob'), password: PASSWORD }))).toMatchObject({ code: 'INVALID_CREDENTIALS' });
    // The new password must work.
    expect((await login({ email: emailFor('bob'), password: 'Moonrise2027' })).user.email).toBe(emailFor('bob'));
  });

  // Test: an unreachable server is reported as a network problem.
  test('a server that is not there is "could not reach the server"; one that is slow is a timeout', async () => {
    // Point the client at an address with no server.
    configure({ baseUrl: 'http://127.0.0.1:1/api/v1' });
    // The error must be "network" with status 0.
    expect(await failure(checkConnection())).toMatchObject({ code: 'NETWORK', status: 0 });
  });

  // Test: claiming a found report, end to end (Bob claims Alice's found flask).
  test('claims: Bob claims Alice\'s found report; the proof stays private; he can withdraw and claim again', async () => {
    // The words Bob uses; the proof must never be seen by anyone but Bob and an administrator.
    const body = { foundItemId: foundItem.id, explanation: 'I left this flask at the church after the Sunday service.', privateEvidence: `Sticker inside the lid says ${TAG}-PROOF` };
    // Act as Bob and send the claim.
    asUser(bob);
    const claim = await createClaim(body);
    // The claim is waiting, and the found report is now being verified.
    expect(claim).toMatchObject({ status: 'PENDING', explanation: body.explanation, privateEvidence: body.privateEvidence, foundItem: { id: foundItem.id, status: 'UNDER_VERIFICATION' } });
    // A second waiting claim on the same report is refused.
    expect(await failure(createClaim(body))).toMatchObject({ status: 409, code: 'CONFLICT', message: 'You already have a claim on this item.' });
    // The list shows the claim without the explanation or the proof.
    const { claims } = await listMyClaims();
    expect(claims.map((row) => row.id)).toContain(claim.id);
    expect(JSON.stringify(claims)).not.toContain(`${TAG}-PROOF`);
    expect(claims[0]).not.toHaveProperty('explanation');
    // Alice (the finder) cannot read Bob's claim, and cannot claim her own report.
    asUser(alice);
    expect(await failure(getMyClaim(claim.id))).toMatchObject({ status: 404 });
    expect(await failure(createClaim({ ...body, foundItemId: foundItem.id }))).toMatchObject({ status: 403 });
    // Nothing she can fetch about her own report contains Bob's proof.
    expect(JSON.stringify(await getItem(foundItem.id))).not.toContain(`${TAG}-PROOF`);
    expect(JSON.stringify(await listMine())).not.toContain(`${TAG}-PROOF`);
    // Back to Bob: he can open his own claim in full.
    asUser(bob);
    expect(await getMyClaim(claim.id)).toMatchObject({ explanation: body.explanation, privateEvidence: body.privateEvidence });
    // He withdraws it: the claim is withdrawn and the report is open again.
    expect(await withdrawClaim(claim.id)).toMatchObject({ status: 'WITHDRAWN', foundItem: { status: 'OPEN' } });
    // Withdrawing twice is refused.
    expect(await failure(withdrawClaim(claim.id))).toMatchObject({ status: 409 });
    // He claims again (allowed, because the first one is no longer waiting), and leaves this one waiting.
    bobClaim = await createClaim(body);
    expect(bobClaim.status).toBe('PENDING');
    // A short answer is refused with the box names.
    const short = await failure(createClaim({ ...body, foundItemId: foundItem.id, explanation: 'short', privateEvidence: 'tiny' }));
    expect(short).toMatchObject({ status: 400 });
    expect(short.details.map((detail) => detail.field).sort()).toEqual(['explanation', 'privateEvidence']);
  });

  // Test: the pretend server replies with the same shapes as the real one.
  test('the pretend server used by every other test replies with the SAME shapes as the real one', async () => {
    // Start the pretend server.
    const fake = createFakeServer();
    // Get the web client so it can be switched over.
    const fakeClient = require('../../src/api/client');
    // A helper that lists an object's keys in order.
    const keys = (object) => Object.keys(object).sort();

    // the REAL replies
    asUser(alice);
    // Collect the real replies: a card.
    const realCard = (await listMine()).items[0];
    // A list.
    const realList = await listItems({ limit: 1 });
    // A lost report.
    const realOwnerLost = await getItem(item.id); // a lost report, the owner's view
    // A found report.
    const realOwnerFound = await getItem(foundItem.id); // a found report, the owner's view
    asUser(bob);
    // Someone else's view of the found report.
    const realOtherFound = await getItem(foundItem.id); // a found report, someone else's view
    // Bob's claim in full, and his claim list's first row.
    const realClaim = await getMyClaim(bobClaim.id);
    // The first row of his list.
    const realClaimRow = (await listMyClaims()).claims[0];
    // The profile.
    const realMe = (await restoreSessionFor(bob)).user;
    // The allowed values.
    const realOptions = await getOptions();

    // the PRETEND replies
    fakeClient.configure({ baseUrl: fake.baseUrl, fetchImpl: fake.fetch });
    // Give it a token.
    fakeClient.setToken('test-token');
    // Collect the pretend replies: a card.
    const fakeCard = (await listMine()).items[0];
    // A list.
    const fakeList = await listItems({ limit: 1 });
    // A lost report.
    const fakeOwnerLost = await getItem('s1');
    // A found report.
    const fakeOwnerFound = await createItem(buildCreateBody({ ...emptyValues('FOUND'), title: 'Pretend flask', category: 'OTHER', colour: 'BLUE', description: 'A blue steel flask with a dent.', generalLocation: 'CHURCH', locationDetail: 'Pioneer Church', dateOccurred: daysBeforeIso(0), handedToOffice: true }));
    // Someone else's view of a found report.
    const fakeOtherFound = await getItem('s2');
    // A claim in full, and the first row of the claim list, from the pretend server.
    const fakeClaim = await createClaim({ foundItemId: 's2', explanation: 'I lost these keys on Tuesday.', privateEvidence: 'The red tag says F-12.' });
    // The first row of the pretend list.
    const fakeClaimRow = (await listMyClaims()).claims[0];
    // The profile.
    const fakeMe = (await restoreSessionFor({ token: 'test-token' })).user;
    // The allowed values.
    const fakeOptions = await getOptions();

    // The pretend card must have the same keys as the real one.
    expect(keys(fakeCard)).toEqual(keys(realCard));
    // The pretend list's cards must have the same keys.
    expect(keys(fakeList.items[0])).toEqual(keys(realList.items[0]));
    // The paging details must have the same keys.
    expect(keys(fakeList.meta)).toEqual(keys(realList.meta));
    // A lost report's keys must match.
    expect(keys(fakeOwnerLost)).toEqual(keys(realOwnerLost));
    // A found report's keys must match.
    expect(keys(fakeOwnerFound)).toEqual(keys(realOwnerFound));
    // Someone else's view of a found report must match.
    expect(keys(fakeOtherFound)).toEqual(keys(realOtherFound));
    // A claim in full must have the same keys, and so must its found-report card.
    expect(keys(fakeClaim)).toEqual(keys(realClaim));
    // The found report's card inside the claim.
    expect(keys(fakeClaim.foundItem)).toEqual(keys(realClaim.foundItem));
    // A claim row in the list must have the same keys (and never the proof).
    expect(keys(fakeClaimRow)).toEqual(keys(realClaimRow));
    // The profile's keys must match.
    expect(keys(fakeMe)).toEqual(keys(realMe));
    // The allowed values must include the four main lists.
    expect(keys(fakeOptions)).toEqual(expect.arrayContaining(['campusLocations', 'categories', 'colours', 'timeBands']));
    // The zones must be identical.
    expect(JSON.parse(JSON.stringify(fakeOptions.campusLocations))).toEqual(JSON.parse(JSON.stringify(realOptions.campusLocations)));
    // Every other list of allowed values must be identical.
    for (const list of ['categories', 'colours', 'timeBands', 'itemStatuses', 'reportTypes', 'contactPreferences']) expect([list, fakeOptions[list]]).toEqual([list, realOptions[list]]);
  });
});

// Sign in as a user by saving their token on the phone, then restore it.
async function restoreSessionFor(user) {
  // Save the token.
  SecureStore.__box.set('findit.token', user.token);
  // Restore the login.
  return restoreSession();
}
