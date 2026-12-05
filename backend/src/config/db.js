// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Everything about talking to MongoDB lives here: connecting, disconnecting,
// reporting the connection state, and turning scary driver errors into plain English.
//
// Terms: MongoDB is the database. Mongoose is the library that lets our code use it.
// MongoDB Atlas is the free cloud service that hosts our MongoDB.

// Load Mongoose, the library that talks to MongoDB.
const mongoose = require('mongoose');

// How long to wait for the database before giving up: 10 seconds.
const DEFAULT_TIMEOUT_MS = 10000;

/** 'connected' or 'disconnected'. Used by the health check. */
function getDatabaseState() {
  // Say "connected" only when the connection is fully up.
  return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
}

/**
 * Connect to MongoDB. Rejects if it cannot connect within `serverSelectionTimeoutMS`
 * (instead of waiting a very long time).
 *
 * `driverOptions` is for tests only (see tests/helpers/database.js). The real server
 * never passes it.
 */
async function connectDatabase({
  uri,
  dbName,
  serverSelectionTimeoutMS = DEFAULT_TIMEOUT_MS,
  driverOptions = {},
}) {
  // Connect, with a time limit instead of waiting a very long time.
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS, ...driverOptions });
}

// Closes the database connection.
async function disconnectDatabase() {
  // Close the connection.
  await mongoose.disconnect();
}

/**
 * Print a short message if the connection drops or comes back while the server runs.
 * Returns a function that switches the messages off (used before a deliberate shutdown,
 * so we do not claim the connection was "lost" when we closed it ourselves).
 */
function attachConnectionLogging(logger = console) {
  // What to print when the connection drops.
  const onDisconnected = () => logger.warn('Database connection lost. Trying to reconnect...');
  // What to print when the connection comes back.
  const onReconnected = () => logger.log('Database connection restored.');
  // Run the first when the connection drops.
  mongoose.connection.on('disconnected', onDisconnected);
  // Run the second when the connection comes back.
  mongoose.connection.on('reconnected', onReconnected);
  // Give back a way to switch the messages off.
  return function detach() {
    // Stop printing the "lost" message.
    mongoose.connection.off('disconnected', onDisconnected);
    // Stop printing the "restored" message.
    mongoose.connection.off('reconnected', onReconnected);
  };
}

/** Ask the database a harmless question to prove it works. Read-only. Used by `npm run check:db`. */
async function inspectDatabase() {
  // Get the database's admin tools.
  const admin = mongoose.connection.db.admin();
  // Ask the database to answer (this fails if it cannot be reached).
  await admin.ping();
  // Ask which MongoDB version it is.
  const info = await admin.serverInfo();
  // Hand back safe facts only.
  return {
    // The server it connected to.
    host: mongoose.connection.host,
    // The database's name.
    databaseName: mongoose.connection.name,
    // The MongoDB version.
    serverVersion: info.version,
  };
}

/**
 * Remove anything secret from a piece of text before it is shown to a human.
 * Replaces the password part of any connection string, plus any extra secrets given.
 */
function redactSecrets(text, extraSecrets = []) {
  // Start with the text as it is.
  let out = String(text);
  // Hide the username and password inside any connection address.
  out = out.replace(/(mongodb(?:\+srv)?:\/\/)[^@\s/]+@/gi, '$1***@');
  // Also hide each extra secret that was given.
  for (const secret of extraSecrets) {
    // Ignore empty or very short secrets, which would hide too much.
    if (secret && String(secret).length >= 4) {
      // Replace every copy of the secret with ***.
      out = out.split(String(secret)).join('***');
    }
  }
  // Hand back the cleaned text.
  return out;
}

/** Pull the username and password out of a connection string, so they can be redacted. */
function secretsFromUri(uri) {
  // Find the username and password inside a connection address.
  const match = /^mongodb(?:\+srv)?:\/\/([^:@/]+):([^@]+)@/i.exec(String(uri || ''));
  // No username and password were found.
  if (!match) return [];
  // Take out the username and the password.
  const [, user, pass] = match;
  // Also work out the password with any %-codes turned back into characters.
  const decoded = (() => {
    // Try to decode it.
    try {
      // Turn the %-codes back into characters.
      return decodeURIComponent(pass);
    } catch {
      // If that fails, use the password as it is.
      return pass;
    }
  })();
  // Hand back every form of the secret to hide.
  return [pass, decoded, user];
}

/**
 * Turn a connection error into a short, plain-English explanation of what is
 * probably wrong and what to check. Never includes the password or the full address.
 */
function describeConnectionError(err, uri) {
  // Everything that must never be shown: the whole address, the password and the username.
  const secrets = [uri, ...secretsFromUri(uri)];
  // `err.reason` is sometimes a text and sometimes an object; only use it when it is text.
  const reasonText = err && typeof err.reason === 'string' ? err.reason : '';
  // Join the error message and its reason.
  const raw = `${err && err.message ? err.message : err} ${reasonText}`;
  // Hide any secrets, then trim spaces.
  const message = redactSecrets(raw, secrets).trim();

  // Will hold the plain-English cause.
  let reason;
  // Will hold the list of things to check.
  let checks;

  // Work out the likely cause from the error, and pick advice to match.
  if (/unescaped|must be escaped|percent-?encod/i.test(message)) {
    // The password has special characters that need encoding.
    reason = 'The password in MONGODB_URI contains special characters that are not encoded.';
    // What to try.
    checks = [
      'The simplest fix: in Atlas, set a new database password using only letters and digits.',
      'Then paste the new password into MONGODB_URI (no spaces, no < > signs).',
    ];
  } else if (err && (err.code === 18 || /bad auth|authentication failed|auth.*failed/i.test(message))) {
    // The username or password is wrong.
    reason = 'The database rejected the username or password.';
    // What to try.
    checks = [
      'In MONGODB_URI, check the username and password are exactly what you set in Atlas (Database Access).',
      'Passwords are case-sensitive. Make sure no < > placeholder text was left in.',
      'If the password has special characters, set a new one with only letters and digits.',
    ];
  } else if (/ENOTFOUND|EAI_AGAIN|querySrv|getaddrinfo/i.test(message)) {
    // The database address could not be found.
    reason = 'The database address could not be found.';
    // What to try.
    checks = [
      'Check your internet connection.',
      'Copy the connection string from Atlas again. The part after the @ sign must be your cluster address.',
    ];
  } else if (
    (err && err.name === 'MongooseServerSelectionError') ||
    /server selection|timed out|ECONNREFUSED|ETIMEDOUT/i.test(message)
  ) {
    // No answer in time: usually Atlas Network Access or the internet.
    reason = 'The database did not answer in time.';
    // What to try.
    checks = [
      'MOST COMMON: in Atlas, open Network Access and make sure your current IP address is on the list.',
      'Check your internet connection (a VPN or a strict firewall can block it).',
      'On a slow or mobile connection, give it longer: add MONGODB_TIMEOUT_MS=30000 to backend/.env and try again.',
      'Check your Atlas cluster is running and not paused.',
    ];
  } else {
    // Anything else: a general message.
    reason = 'An unexpected database error occurred.';
    // What to do.
    checks = ['Copy the technical detail below and send it to your assistant.'];
  }

  // Put the explanation together as lines of text.
  return [
    // The first line says what is probably wrong.
    `Could not connect to MongoDB. ${reason}`,
    // Then each thing to check, as a bullet.
    ...checks.map((line) => `  - ${line}`),
    // Last, the technical detail, with secrets hidden.
    `Technical detail: ${message}`,
  ].join('\n');
}

// Make these available to other files.
module.exports = {
  getDatabaseState,
  connectDatabase,
  disconnectDatabase,
  attachConnectionLogging,
  inspectDatabase,
  redactSecrets,
  secretsFromUri,
  describeConnectionError,
};
