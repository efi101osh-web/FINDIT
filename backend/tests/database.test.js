// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Tests that need a REAL MongoDB. With plain `npm test` they show as "skipped".
// Run them with `npm run test:db` (see documentation/SETUP_GUIDE.md).

// Load the library that sends fake web requests to the app.
const request = require('supertest');
// Load the test app builder.
const { makeTestApp } = require('./helpers/testConfig');
// Load the database functions.
const { getDatabaseState, inspectDatabase, disconnectDatabase } = require('../src/config/db');
// Load the database library.
const mongoose = require('mongoose');
// Load the database test helpers.
const {
  describeWithDatabase,
  connectTestDatabase,
  cleanUpTestDatabase,
} = require('./helpers/database');

// A test app.
const app = makeTestApp();

// Run these tests only when the test database is available.
describeWithDatabase('real MongoDB connection', () => {
  let dbName;

  // Connect to the test database first.
  beforeAll(async () => {
    dbName = await connectTestDatabase();
  });

  // Delete the test database at the end.
  afterAll(async () => {
    await cleanUpTestDatabase();
  });

  // Check that connecting works and the state is "connected".
  test('T-DB-02: connecting works and the state is "connected", using the database name we asked for', () => {
    expect(mongoose.connection.readyState).toBe(1);
    expect(getDatabaseState()).toBe('connected');
    expect(mongoose.connection.name).toBe(dbName);
  });

  // Check that the health check reports the database as connected.
  test('T-HLT-01: the health check reports database "connected"', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.database).toBe('connected');
  });

  // Check that the inspection function returns the name, address and version.
  test('inspectDatabase (used by `npm run check:db`) returns the name, address and server version', async () => {
    const info = await inspectDatabase();
    expect(info.databaseName).toBe(dbName);
    expect(info.serverVersion).toMatch(/^\d+\.\d+\.\d+/);
    expect(typeof info.host).toBe('string');
  });

  // Check that data can really be written and read back.
  test('data can really be written and read back (proves this is a genuine working database)', async () => {
    const collection = mongoose.connection.collection('connection_check');
    await collection.insertOne({ note: 'hello', at: new Date() });
    const found = await collection.findOne({ note: 'hello' });
    expect(found).not.toBeNull();
    expect(found.note).toBe('hello');
  });

  // Check that health honestly reports "disconnected" afterwards.
  test('T-DB-03: after disconnecting, health honestly reports "disconnected" (and the server stays up)', async () => {
    await disconnectDatabase();
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.data.database).toBe('disconnected');
  });
});
