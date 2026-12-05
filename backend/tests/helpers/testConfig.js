// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// A ready-made, safe configuration and app for tests. It never reads your .env, uses a
// throwaway signing key, and hashes passwords with the fastest setting (4) so tests run quickly.

// Load the settings reader.
const { loadConfig } = require('../../src/config/env');
// Load the app builder.
const { createApp } = require('../../src/app');

// A fake signing key, used only in tests (66 characters).
const TEST_JWT_SECRET = 'test-only-signing-key-'.repeat(3); // 66 characters, used only in tests

// Limits so high that ordinary tests never meet the rate limiter.
// (The rate-limit tests build their own app with small limits.)
const RELAXED_LIMITS = { globalMax: 1000000, loginFailuresMax: 1000000, registerMax: 1000000, uploadMax: 1000000, claimMax: 1000000 };

// Build safe test settings; a test may override any of them.
function makeTestConfig(overrides = {}) {
  // Test mode, the test key and the fastest password setting.
  return loadConfig({ NODE_ENV: 'test', JWT_SECRET: TEST_JWT_SECRET, BCRYPT_ROUNDS: '4', ...overrides });
}

// Build an app from safe test settings, with relaxed limits.
function makeTestApp(overrides = {}, options = {}) {
  // Create the app.
  return createApp(makeTestConfig(overrides), { rateLimits: RELAXED_LIMITS, ...options });
}

// Share these helpers with the test files.
module.exports = { TEST_JWT_SECRET, makeTestConfig, makeTestApp };
