// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Tests against a REAL MongoDB that has a login turned on, so that a wrong-password
// failure is a genuine error from the real database (not one we invented).
// Skipped with plain `npm test`; run with `npm run test:db`.

// Load the in-memory database tool.
const { MongoMemoryServer } = require('mongodb-memory-server-core');
// Load the database library.
const mongoose = require('mongoose');
// Load the database functions.
const {
  connectDatabase,
  disconnectDatabase,
  getDatabaseState,
  describeConnectionError,
} = require('../src/config/db');
// Load the database test helpers.
const { describeWithDatabase, TEST_DRIVER_OPTIONS } = require('./helpers/database');
// Load the test database version.
const MONGO_VERSION = require('./helpers/mongoVersion');

// The root user's name.
const ROOT_USER = 'root';
// The correct password.
const ROOT_PASSWORD = 'RightPassw0rd';
// A wrong password.
const WRONG_PASSWORD = 'WrongPassw0rd';

// Run these tests only when the test database is available.
describeWithDatabase('MongoDB with a login turned on', () => {
  let mongod;
  let hostAndPort;

  // Start a database that requires a login.
  beforeAll(async () => {
    mongod = await MongoMemoryServer.create({
      binary: { version: MONGO_VERSION },
      auth: { enable: true, customRootName: ROOT_USER, customRootPwd: ROOT_PASSWORD },
    });
    hostAndPort = mongod.getUri().replace(/^mongodb:\/\//, '').replace(/\/.*$/, '');
  }, 60000);

  // Stop it at the end.
  afterAll(async () => {
    await disconnectDatabase();
    if (mongod) await mongod.stop();
  });

  const uriFor = (password) => `mongodb://${ROOT_USER}:${password}@${hostAndPort}/?authSource=admin`;

  // Check that a wrong password is rejected, explained and never leaked.
  test('T-DB-04: a wrong password is rejected by the real database, explained in plain English, and never leaked', async () => {
    const uri = uriFor(WRONG_PASSWORD);

    let caught;
    try {
      await connectDatabase({ uri, dbName: 'findit', serverSelectionTimeoutMS: 5000, driverOptions: TEST_DRIVER_OPTIONS });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeDefined();
    expect(getDatabaseState()).toBe('disconnected');

    const text = describeConnectionError(caught, uri);
    expect(text).toMatch(/username or password/i);
    expect(text).not.toContain(WRONG_PASSWORD);
    expect(text).not.toContain(uri);
  });

  // Check that the correct password connects.
  test('the correct password connects, so the test above fails for the right reason', async () => {
    await connectDatabase({
      uri: uriFor(ROOT_PASSWORD),
      dbName: 'findit',
      serverSelectionTimeoutMS: 5000,
      driverOptions: TEST_DRIVER_OPTIONS,
    });
    expect(mongoose.connection.readyState).toBe(1);
    expect(getDatabaseState()).toBe('connected');
  });
});
