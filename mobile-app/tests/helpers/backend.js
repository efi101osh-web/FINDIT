// Lets tests compare the app with the REAL backend code in ../backend (same repository), so the
// two cannot drift apart. If the backend's libraries are not installed, those tests are SKIPPED
// (and reported as skipped), never silently passed. Run `npm ci` in backend/ to enable them.

// Load Node's file tools.
const fs = require('fs');
// Load Node's path tools.
const path = require('path');

// Where the backend folder is.
const backendRoot = path.resolve(__dirname, '..', '..', '..', 'backend');
// Whether the backend's libraries are installed.
const available = fs.existsSync(path.join(backendRoot, 'node_modules', 'zod'));

// If they are not installed, warn that the comparison tests are skipped.
if (!available) {
  // eslint-disable-next-line no-console
  console.warn('[tests] Backend comparison tests are SKIPPED: run "npm ci" in the backend folder to include them.');
}

// Use the real describe when the backend is available, otherwise skip.
const describeWithBackend = available ? describe : describe.skip;
// Load a file from the backend folder.
const fromBackend = (relative) => require(path.join(backendRoot, relative));

// Share these helpers with the test files.
module.exports = { describeWithBackend, fromBackend, backendAvailable: available };
