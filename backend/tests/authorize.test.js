// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Role-based access (authorize) against a REAL MongoDB. No admin endpoints exist yet (Stage 12),
// so these tests build a tiny app with two protected routes using the real middleware.

// Load the library that sends fake web requests to the app.
const request = require('supertest');
// Load Express, the web framework.
const express = require('express');
// Load the library that makes login tokens.
const jwt = require('jsonwebtoken');
// Load the user model.
const User = require('../src/models/User');
// Load the services.
const createServices = require('../src/services');
// Load the login check.
const createAuthenticate = require('../src/middleware/authenticate');
// Load the role check.
const authorize = require('../src/middleware/authorize');
// Load the error handler.
const createErrorHandler = require('../src/middleware/errorHandler');
// Load the test settings.
const { makeTestConfig, TEST_JWT_SECRET } = require('./helpers/testConfig');
// Load the database test helpers.
const { describeWithDatabase, connectTestDatabase, cleanUpTestDatabase } = require('./helpers/database');
// Load the user helper.
const { createUserDirectly } = require('./helpers/users');

// Build the test settings.
const config = makeTestConfig();
// Build the services.
const services = createServices(config);
// Build the login check.
const authenticate = createAuthenticate(services);

// A tiny app used only by these tests.
const app = express();
// A route that only administrators may use.
app.get('/admin-only', authenticate, authorize('admin'), (req, res) => res.json({ ok: true, role: req.user.role }));
// A route for administrators and recovery officers.
app.get('/staff', authenticate, authorize('admin', 'recovery_officer'), (req, res) => res.json({ ok: true }));
// Turn errors into tidy replies.
app.use(createErrorHandler(config));

// Make a valid login header for a user.
const bearer = (user) => `Bearer ${services.tokens.issue(user._id)}`;
// Send a GET request, with the user's login when given.
const get = (path, user) => {
  const req = request(app).get(path);
  return user ? req.set('Authorization', bearer(user)) : req;
};

// Run these tests only when the test database is available.
describeWithDatabase('role-based access', () => {
  let regular, admin, officer;
  // Connect and create the test users first.
  beforeAll(async () => {
    await connectTestDatabase();
    regular = (await createUserDirectly({ role: 'user' })).user;
    admin = (await createUserDirectly({ role: 'admin' })).user;
    officer = (await createUserDirectly({ role: 'recovery_officer' })).user;
  });
  // Delete the test database at the end.
  afterAll(cleanUpTestDatabase);

  // Check that no login gives 401, not 403.
  test('no login: 401 (not 403)', async () => {
    expect((await get('/admin-only')).status).toBe(401);
  });

  // Check that a regular user is refused on an admin route.
  test('T-ADM-01: a regular user is refused (403 FORBIDDEN) on an admin-only route', async () => {
    const res = await get('/admin-only', regular);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  // Check that an administrator is allowed.
  test('an administrator is allowed', async () => {
    const res = await get('/admin-only', admin);
    expect(res.status).toBe(200);
    expect(res.body.role).toBe('admin');
  });

  // Check that a recovery officer is allowed only where the route lists that role.
  test('a recovery officer is allowed only where the route lists that role', async () => {
    expect((await get('/staff', officer)).status).toBe(200);
    expect((await get('/admin-only', officer)).status).toBe(403);
    expect((await get('/staff', regular)).status).toBe(403);
  });

  // Check that a role claimed inside the token is ignored.
  test('a role written inside the token is ignored: the role always comes from the database', async () => {
    const forged = jwt.sign({ role: 'admin' }, TEST_JWT_SECRET, {
      algorithm: 'HS256',
      issuer: 'findit-api',
      subject: String(regular._id),
      expiresIn: '1h',
    });
    const res = await request(app).get('/admin-only').set('Authorization', `Bearer ${forged}`);
    expect(res.status).toBe(403);
  });

  // Check that a role change applies on the very next request.
  test('changing a role takes effect on the very next request, with the same token', async () => {
    const person = (await createUserDirectly({ role: 'admin' })).user;
    expect((await get('/admin-only', person)).status).toBe(200);
    await User.updateOne({ _id: person._id }, { role: 'user' });
    expect((await get('/admin-only', person)).status).toBe(403);
  });

  // Check that a suspended administrator is refused everywhere.
  test('a suspended administrator is refused everywhere (403 ACCOUNT_SUSPENDED)', async () => {
    const person = (await createUserDirectly({ role: 'admin', accountStatus: 'SUSPENDED' })).user;
    const res = await get('/admin-only', person);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_SUSPENDED');
  });
});
