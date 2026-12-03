// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Helpers for creating and logging in test users.

// Load the library that sends fake web requests to the app.
const request = require('supertest');
// Load the password scrambler.
const bcrypt = require('bcryptjs');
// Load the user model.
const User = require('../../src/models/User');

// A counter that keeps the emails unique.
let counter = 0;
// Make a new email address each time.
const uniqueEmail = (prefix = 'user') => `${prefix}${Date.now()}${counter++}@example.com`;

// A password that passes the rules.
const PASSWORD = 'Sunrise2026';

/** Register through the real API. Returns the response body data plus the credentials used. */
async function registerViaApi(app, overrides = {}) {
  // Build the sign-up details, with optional changes.
  const body = { fullName: 'Test Person', email: uniqueEmail(), password: PASSWORD, ...overrides };
  // Send the sign-up request.
  const res = await request(app).post('/api/v1/auth/register').send(body);
  // Return the reply, the details used, the data and the token.
  return { res, body, data: res.body.data, token: res.body.data && res.body.data.token };
}

/** Insert a user straight into the database (used for staff roles and suspended accounts). */
async function createUserDirectly({ role = 'user', accountStatus = 'ACTIVE', password = PASSWORD, email, fullName } = {}) {
  // Scramble the password with the fastest setting.
  const passwordHash = await bcrypt.hash(password, 4);
  // Save the user straight into the database.
  const user = await User.create({
    // A default name based on the role.
    fullName: fullName || `Test ${role}`,
    // A unique email unless one was given.
    email: email || uniqueEmail(role),
    // The scrambled password.
    passwordHash,
    // The role.
    role,
    // The account status.
    accountStatus,
  });
  // Return the user and the login details.
  return { user, email: user.email, password };
}

// Log in through the real API.
async function loginViaApi(app, email, password = PASSWORD) {
  // Send the login request and return the reply.
  return request(app).post('/api/v1/auth/login').send({ email, password });
}

// Share these helpers with the test files.
module.exports = { PASSWORD, uniqueEmail, registerViaApi, createUserDirectly, loginViaApi };
