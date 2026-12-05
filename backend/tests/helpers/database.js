// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Helpers for tests that need a real MongoDB.

// Load the database library.
const mongoose = require('mongoose');
// Load the real connect and disconnect functions.
const { connectDatabase, disconnectDatabase } = require('../../src/config/db');
// Load the function that builds the database indexes.
const { initModels } = require('../../src/models');

// Use `describeWithDatabase` instead of `describe` for tests that need MongoDB.
// With plain `npm test` they show up in the results as "skipped" (never "passed").
const describeWithDatabase = process.env.TEST_MONGO_URI ? describe : describe.skip;

// WHY THIS EXISTS: the MongoDB driver loads Node's `os` module with a dynamic `import()`,
// which Jest's sandbox does not support. Inside Jest the driver then sends an EMPTY
// handshake and the database refuses with "Missing required sub-document 'driver'".
// The driver has an option for handing it the module directly, so tests do that.
// The real server runs in plain Node and does not need this, so it is kept out of src/.
const TEST_DRIVER_OPTIONS = { runtimeAdapters: { os: require('os') } };

/** A different database name for every test file, so tests can never disturb each other. */
function uniqueDbName() {
  // Combine the process id and the time so that the name is unique.
  return `findit_test_${process.pid}_${Date.now()}`;
}

/** Connect Mongoose to the throwaway test database. Returns the database name used. */
async function connectTestDatabase() {
  // Pick a unique database name.
  const dbName = uniqueDbName();
  // Connect to the test database with short waits.
  await connectDatabase({
    // The test database address.
    uri: process.env.TEST_MONGO_URI,
    // The unique name.
    dbName,
    // Give up quickly if it cannot be reached.
    serverSelectionTimeoutMS: 5000,
    // Apply the workaround for the Jest driver problem.
    driverOptions: TEST_DRIVER_OPTIONS,
  });
  // Build the indexes (for example the unique email) before any test runs.
  await initModels(); // build the indexes (e.g. the unique email) before any test runs
  // Return the name that was used.
  return dbName;
}

/** Delete the test database and disconnect. Call in `afterAll`. */
async function cleanUpTestDatabase() {
  // Only when the connection is open,
  if (mongoose.connection.readyState === 1) {
    // delete the whole test database.
    await mongoose.connection.dropDatabase();
  }
  // Close the connection.
  await disconnectDatabase();
}

// Share these helpers with the test files.
module.exports = { describeWithDatabase, connectTestDatabase, cleanUpTestDatabase, TEST_DRIVER_OPTIONS };
