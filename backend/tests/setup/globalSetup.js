// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Runs ONCE before all tests. Decides whether tests that need a real MongoDB can run.
//
//   npm test           -> database tests are SKIPPED (and reported as skipped, never as passed)
//   npm run test:db    -> starts a throwaway in-memory MongoDB and runs them too
//
// If you explicitly ask for database tests (test:db) and the database cannot start,
// the whole run FAILS loudly. It never quietly skips what you asked for.
//
// The test database is a real MongoDB program, started on your own machine, living in
// memory and deleted afterwards. It never touches MongoDB Atlas or any real data.

// Load the tool that starts a throwaway MongoDB in memory.
const { MongoMemoryServer } = require('mongodb-memory-server-core');

// Load the MongoDB version that the tests use.
const MONGO_VERSION = require('../helpers/mongoVersion');

// The function Jest runs once before all tests.
module.exports = async function globalSetup() {
  // Assume there is no test database until one is started.
  process.env.TEST_MONGO_URI = '';

  // Without test:db, do not start a database.
  if (process.env.TEST_DB !== 'memory') {
    // Tell the person that the database tests are skipped.
    console.log(
      '\n[tests] Database tests are SKIPPED. Run "npm run test:db" to include them ' +
        '(first run downloads MongoDB once; see the setup guide).'
    );
    // Stop here: there is nothing to start.
    return;
  }

  // Say that the test database is starting.
  console.log(`\n[tests] Starting a throwaway MongoDB ${MONGO_VERSION} (first run downloads it)...`);
  // Start the throwaway in-memory MongoDB.
  const mongod = await MongoMemoryServer.create({ binary: { version: MONGO_VERSION } });
  // Remember it so that the teardown can stop it.
  globalThis.__MONGOD__ = mongod;
  // Tell the tests where to connect.
  process.env.TEST_MONGO_URI = mongod.getUri();
  // Say that it is ready.
  console.log('[tests] Test database is ready.');
};
