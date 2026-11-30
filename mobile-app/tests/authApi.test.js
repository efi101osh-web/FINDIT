import * as SecureStore from 'expo-secure-store';
import { changePassword, login, logout, register, restoreSession, updateProfile } from '../src/api/authApi';
import { getToken, setToken } from '../src/api/client';
import { ApiError } from '../src/api/ApiError';

const sent = () => fakeServer.requests[fakeServer.requests.length - 1];
const failure = async (promise) => promise.then(() => null, (error) => error);
const stored = () => SecureStore.__box.get('findit.token');

describe('login', () => {
  test('sends only the email and password, with no token', async () => {
    setToken(null);
    await login({ email: 'amina.yusuf@example.com', password: 'Sunrise2026', somethingElse: 'x' });
    expect(sent().path).toBe('/auth/login');
    expect(sent().body).toEqual({ email: 'amina.yusuf@example.com', password: 'Sunrise2026' });
    expect(sent().headers.Authorization).toBeUndefined();
  });
  test('even with an old token still in memory, login and sign-up do NOT send it', async () => {
    setToken('stale-token-from-before');
    await login({ email: 'amina.yusuf@example.com', password: 'Sunrise2026' });
    expect(fakeServer.requests.filter((request) => request.path === '/auth/login')[0].headers.Authorization).toBeUndefined();
    setToken('stale-token-from-before');
    await register({ fullName: 'Tunde Bello', email: 'tunde@example.com', password: 'Sunrise2026' });
    expect(fakeServer.requests.filter((request) => request.path === '/auth/register')[0].headers.Authorization).toBeUndefined();
  });
  test('returns the person, remembers the token on the phone, and uses it from now on', async () => {
    setToken(null);
    const session = await login({ email: 'amina.yusuf@example.com', password: 'Sunrise2026' });
    expect(session.user).toMatchObject({ fullName: 'Amina Yusuf', email: 'amina.yusuf@example.com', role: 'user' });
    expect(session.token).toMatch(/^token-/);
    expect(stored()).toBe(session.token);
    expect(getToken()).toBe(session.token);
  });
  test('never returns or stores a password', async () => {
    const session = await login({ email: 'amina.yusuf@example.com', password: 'Sunrise2026' });
    expect(JSON.stringify(session)).not.toContain('Sunrise2026');
    expect(JSON.stringify([...SecureStore.__box.values()])).not.toContain('Sunrise2026');
  });
  test('a wrong password is the server\'s plain message, and nothing is stored', async () => {
    setToken(null);
    const error = await failure(login({ email: 'amina.yusuf@example.com', password: 'wrong' }));
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS', message: 'Incorrect email or password.' });
    expect(stored()).toBeUndefined();
    expect(getToken()).toBeNull();
  });
  test('the same message for an unknown email', async () => {
    const error = await failure(login({ email: 'nobody@example.com', password: 'Sunrise2026' }));
    expect(error.message).toBe('Incorrect email or password.');
  });
});

describe('register', () => {
  test('sends ONLY the name, email and password (never a role)', async () => {
    await register({ fullName: 'Tunde Bello', email: 'tunde@example.com', password: 'Sunrise2026', role: 'admin' });
    expect(sent().body).toEqual({ fullName: 'Tunde Bello', email: 'tunde@example.com', password: 'Sunrise2026' });
  });
  test('signs the new person in and remembers the token', async () => {
    const session = await register({ fullName: 'Tunde Bello', email: 'tunde@example.com', password: 'Sunrise2026' });
    expect(session.user).toMatchObject({ fullName: 'Tunde Bello', role: 'user' });
    expect(stored()).toBe(session.token);
  });
  test('an email that is already used is the server\'s refusal, naming the field', async () => {
    const error = await failure(register({ fullName: 'Amina Again', email: 'amina.yusuf@example.com', password: 'Sunrise2026' }));
    expect(error).toMatchObject({ status: 409, code: 'CONFLICT', message: 'An account with this email already exists.' });
    expect(error.details).toEqual([{ field: 'email', message: 'An account with this email already exists.' }]);
    expect(stored()).toBeUndefined();
  });
});

describe('restoreSession (opening the app)', () => {
  test('nothing saved: signed out, and no token is used', async () => {
    expect(await restoreSession()).toBeNull();
    expect(getToken()).toBeNull();
  });
  test('a saved token that still works brings the person straight back', async () => {
    SecureStore.__box.set('findit.token', 'test-token');
    const session = await restoreSession();
    expect(session.user.fullName).toBe('Amina Yusuf');
    expect(session.token).toBe('test-token');
    expect(sent().path).toBe('/auth/me');
    expect(sent().headers.Authorization).toBe('Bearer test-token');
    expect(getToken()).toBe('test-token');
  });
  test('a saved token that has expired is forgotten, and the person is signed out', async () => {
    SecureStore.__box.set('findit.token', 'old-expired-token');
    expect(await restoreSession()).toBeNull();
    expect(stored()).toBeUndefined();
    expect(getToken()).toBeNull();
  });
  test('if the server cannot be reached, the error is passed on, no token is used, and the saved login is KEPT for next time', async () => {
    SecureStore.__box.set('findit.token', 'test-token');
    fakeServer.behaviour.offline = true;
    const error = await failure(restoreSession());
    expect(error.code).toBe('NETWORK');
    expect(stored()).toBe('test-token');
    expect(getToken()).toBeNull();
  });
});

describe('logout', () => {
  test('forgets the token everywhere', async () => {
    await login({ email: 'amina.yusuf@example.com', password: 'Sunrise2026' });
    expect(stored()).toBeDefined();
    await logout();
    expect(stored()).toBeUndefined();
    expect(getToken()).toBeNull();
  });
});

describe('profile', () => {
  test('updateProfile sends what it is given and returns the updated person', async () => {
    const user = await updateProfile({ fullName: 'Amina Y. Yusuf', phoneNumber: null });
    expect(sent()).toMatchObject({ method: 'PATCH', path: '/users/me', body: { fullName: 'Amina Y. Yusuf', phoneNumber: null } });
    expect(user).toMatchObject({ fullName: 'Amina Y. Yusuf', phoneNumber: null });
    expect(user).not.toHaveProperty('password');
  });
  test('changePassword names the two passwords and nothing else', async () => {
    await changePassword({ currentPassword: 'Sunrise2026', newPassword: 'Moonrise2027', confirm: 'Moonrise2027' });
    expect(sent().body).toEqual({ currentPassword: 'Sunrise2026', newPassword: 'Moonrise2027' });
  });
  test('a wrong current password is shown against that field', async () => {
    const error = await failure(changePassword({ currentPassword: 'nope1234', newPassword: 'Moonrise2027' }));
    expect(error.details).toEqual([{ field: 'currentPassword', message: 'Current password is incorrect.' }]);
  });
});
