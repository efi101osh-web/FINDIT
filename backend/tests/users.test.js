// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Profile and password management for the logged-in user (against a REAL MongoDB).
// Test IDs refer to documentation/TEST_PLAN.md.

// Load the library that sends fake web requests to the app.
const request = require('supertest');
// Load the database library.
const mongoose = require('mongoose');
// Load the user model.
const User = require('../src/models/User');
// Load the test app builder.
const { makeTestApp } = require('./helpers/testConfig');
// Load the database test helpers.
const { describeWithDatabase, connectTestDatabase, cleanUpTestDatabase } = require('./helpers/database');
// Load the user helpers.
const { PASSWORD, registerViaApi, loginViaApi } = require('./helpers/users');

// A test app.
const app = makeTestApp();
// Read users straight from the database, bypassing the model.
const rawUsers = () => mongoose.connection.collection('users');
// Send a PATCH request to /users/me with a login.
const patch = (path, token, body) => request(app).patch(`/api/v1/users/me${path}`).set('Authorization', `Bearer ${token}`).send(body);

// Tests for editing the profile.
describeWithDatabase('PATCH /users/me (profile)', () => {
  // Connect to the test database first.
  beforeAll(connectTestDatabase);
  // Delete the test database at the end.
  afterAll(cleanUpTestDatabase);

  // Check that permitted fields are updated and saved.
  test('T-USR-01: updates the permitted fields and saves them', async () => {
    const { body, token, data } = await registerViaApi(app);
    await new Promise((r) => setTimeout(r, 15)); // so updatedAt visibly changes

    const res = await patch('', token, { fullName: '  Amina B. Yusuf ', phoneNumber: '+234 80 9999 9999', contactPreference: 'EMAIL' });
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({
      id: data.user.id,
      fullName: 'Amina B. Yusuf',
      phoneNumber: '+234 80 9999 9999',
      contactPreference: 'EMAIL',
      email: body.email,
      role: 'user',
    });
    const stored = await rawUsers().findOne({ email: body.email });
    expect(stored.fullName).toBe('Amina B. Yusuf');
    expect(stored.updatedAt.getTime()).toBeGreaterThan(stored.createdAt.getTime());
  });

  // Check that sending one field changes only that field.
  test('sending only one field changes only that field', async () => {
    const { token, data } = await registerViaApi(app, { fullName: 'Original Name', phoneNumber: '+234 801 234 5678' });
    const res = await patch('', token, { contactPreference: 'PHONE' });
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ fullName: 'Original Name', phoneNumber: '+234 801 234 5678', contactPreference: 'PHONE', id: data.user.id });
  });

  // Check that null removes the phone number.
  test('null clears the phone number (the field is removed from the database)', async () => {
    const { body, token } = await registerViaApi(app, { phoneNumber: '+234 801 234 5678' });
    const res = await patch('', token, { phoneNumber: null });
    expect(res.status).toBe(200);
    expect(res.body.data.user.phoneNumber).toBeNull();
    expect(await rawUsers().findOne({ email: body.email, phoneNumber: { $exists: true } })).toBeNull();
  });

  // Check that email, role, status and the hash cannot be changed here.
  test('T-USR-02: email, role, account status and the hash cannot be changed here, and nothing is changed', async () => {
    const { body, token } = await registerViaApi(app);
    for (const attempt of [
      { email: 'hijack@example.com' },
      { role: 'admin' },
      { accountStatus: 'SUSPENDED' },
      { passwordHash: 'x' },
      { fullName: 'Valid Name', role: 'admin' }, // a valid change with a forbidden extra
    ]) {
      const res = await patch('', token, attempt);
      expect([JSON.stringify(attempt), res.status]).toEqual([JSON.stringify(attempt), 400]);
    }
    const stored = await rawUsers().findOne({ email: body.email });
    expect(stored.role).toBe('user');
    expect(stored.accountStatus).toBe('ACTIVE');
    expect(stored.fullName).toBe('Test Person'); // even the valid part of the mixed request was not applied
  });

  // Check that an empty update and invalid values are refused.
  test('an empty update and invalid values are 400s', async () => {
    const { token } = await registerViaApi(app);
    expect((await patch('', token, {})).status).toBe(400);
    expect((await patch('', token, { fullName: 'A' })).status).toBe(400);
    expect((await patch('', token, { contactPreference: 'PIGEON' })).status).toBe(400);
  });

  // Check that no login gives 401 even when the body is invalid.
  test('without a login it is a 401, even when the body is also invalid (login is checked first)', async () => {
    const res = await request(app).patch('/api/v1/users/me').send({ role: 'admin' });
    expect(res.status).toBe(401);
  });
});

// Tests for changing the password.
describeWithDatabase('PATCH /users/me/password', () => {
  // Connect to the test database first.
  beforeAll(connectTestDatabase);
  // Delete the test database at the end.
  afterAll(cleanUpTestDatabase);

  // Check that the right current password works: the new one logs in, the old one does not.
  test('T-USR-03: with the right current password it works: the new one logs in, the old one does not, and the hash changed', async () => {
    const { body, token } = await registerViaApi(app);
    const before = (await rawUsers().findOne({ email: body.email })).passwordHash;

    const res = await patch('/password', token, { currentPassword: PASSWORD, newPassword: 'Moonrise2027' });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ message: 'Password updated.' });

    expect((await loginViaApi(app, body.email, 'Moonrise2027')).status).toBe(200);
    expect((await loginViaApi(app, body.email, PASSWORD)).status).toBe(401);
    const after = (await rawUsers().findOne({ email: body.email })).passwordHash;
    expect(after).not.toBe(before);
    expect(after).toMatch(/^\$2[aby]\$/);
  });

  // Check that a wrong current password is a 400 on that field.
  test('T-USR-04: a wrong current password is a 400 on "currentPassword" (not a 401), and the password is unchanged', async () => {
    const { body, token } = await registerViaApi(app);
    const res = await patch('/password', token, { currentPassword: 'WrongPassword9', newPassword: 'Moonrise2027' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0].field).toBe('currentPassword');
    expect((await loginViaApi(app, body.email, PASSWORD)).status).toBe(200);
  });

  // Check that weak, unchanged and extra values are refused.
  test('a weak new password, an unchanged password and extra fields are all 400', async () => {
    const { token } = await registerViaApi(app);
    expect((await patch('/password', token, { currentPassword: PASSWORD, newPassword: 'weak' })).status).toBe(400);
    expect((await patch('/password', token, { currentPassword: PASSWORD, newPassword: PASSWORD })).status).toBe(400);
    expect((await patch('/password', token, { currentPassword: PASSWORD, newPassword: 'Moonrise2027', role: 'admin' })).status).toBe(400);
  });

  // Check the documented limitation: an old token keeps working until it expires.
  test('T-USR-05: KNOWN LIMITATION (documented): an existing token keeps working after a password change until it expires', async () => {
    const { token } = await registerViaApi(app);
    await patch('/password', token, { currentPassword: PASSWORD, newPassword: 'Moonrise2027' });
    const res = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200); // see documentation/SECURITY_PLAN.md section 4, accepted risk 1
  });

  // Check that a suspended user cannot change the password.
  test('a suspended user cannot change a password', async () => {
    const { body, token } = await registerViaApi(app);
    await User.updateOne({ email: body.email }, { accountStatus: 'SUSPENDED' });
    expect((await patch('/password', token, { currentPassword: PASSWORD, newPassword: 'Moonrise2027' })).status).toBe(403);
  });
});
