// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Runs ONCE after all tests: stops the throwaway MongoDB if one was started.

// The function Jest runs once after all tests.
module.exports = async function globalTeardown() {
  // If a test database was started,
  if (globalThis.__MONGOD__) {
    // stop it.
    await globalThis.__MONGOD__.stop();
  }
};
