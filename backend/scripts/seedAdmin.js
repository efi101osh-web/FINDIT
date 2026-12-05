// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// `npm run seed:admin`: creates the first administrator account in your database.
//
// Put these three lines in backend/.env first (see .env.example):
//     SEED_ADMIN_EMAIL=you@example.com
//     SEED_ADMIN_PASSWORD=<a strong password>
//     SEED_ADMIN_NAME=Your Name            (optional)
//
// Afterwards DELETE the SEED_ADMIN_PASSWORD line from .env: it is only needed once.
// This script never prints the password.
//
//   npm run seed:admin                run normally
//   npm run seed:admin -- --promote   also turn an existing REGULAR account with that email into an admin

// Load the function that reads and checks the settings.
const { loadConfigFromProcess } = require('../src/config/env');
// Load the database helpers.
const {
  connectDatabase,
  disconnectDatabase,
  describeConnectionError,
} = require('../src/config/db');
// Load the helper that waits for the database indexes.
const { initModels } = require('../src/models');
// Load the password helper.
const createPasswordService = require('../src/services/passwordService');
// Load the function that creates the administrator.
const { seedAdmin } = require('../src/services/adminSeedService');

// Creates the first administrator; returns 0 for success or 1 for failure.
async function main() {
  // Will hold the checked settings.
  let config;
  // Try to read and check the settings.
  try {
    // Read the settings from the environment.
    config = loadConfigFromProcess();
  } catch (err) {
    // Say what is wrong with the settings.
    console.error(`Settings problem: ${err.message}`);
    // Report failure.
    return 1;
  }
  // The connection string is missing.
  if (!config.mongodbUri) {
    // Say so.
    console.error('MONGODB_URI is not set in backend/.env (see documentation/SETUP_GUIDE.md Part 3).');
    // Report failure.
    return 1;
  }
  // Read the administrator's details from the settings.
  const { SEED_ADMIN_EMAIL: email, SEED_ADMIN_PASSWORD: password, SEED_ADMIN_NAME: fullName } = process.env;
  // Both an email and a password are required.
  if (!email || !password) {
    // Say what to set.
    console.error('Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in backend/.env first (see .env.example).');
    // Report failure.
    return 1;
  }

  // Try to connect to the database.
  try {
    // Connect to MongoDB with the configured wait.
    await connectDatabase({ uri: config.mongodbUri, dbName: config.dbName, serverSelectionTimeoutMS: config.dbTimeoutMs });
  } catch (err) {
    // Explain what is probably wrong, with secrets hidden.
    console.error(describeConnectionError(err, config.mongodbUri));
    // Report failure.
    return 1;
  }

  // Try to create or promote the administrator.
  try {
    // Wait for the database indexes.
    await initModels();
    // Make the password helper.
    const passwords = createPasswordService({ rounds: config.bcryptRounds });
    // Do the work and find out what happened.
    const { status, user } = await seedAdmin({
      // The administrator's email.
      email,
      // The password to scramble and store.
      password,
      // Use the default name if none was given.
      fullName: fullName || undefined,
      // The password helper.
      passwords,
      // Only promote an existing regular account if --promote was typed.
      promote: process.argv.includes('--promote'),
    });

    // It was created or promoted: say so.
    if (status === 'created' || status === 'promoted') {
      // Announce the new administrator.
      console.log(`SUCCESS: ${user.email} is now an administrator${status === 'promoted' ? ' (promoted from a regular account; password unchanged)' : ''}.`);
      // Remind them to delete the password line.
      console.log('NEXT: delete the SEED_ADMIN_PASSWORD line from backend/.env. It is not needed any more.');
      // Report success.
      return 0;
    }
    // It already was an administrator: nothing needed doing.
    if (status === 'already_admin') {
      // Say that nothing was changed.
      console.log(`Nothing to do: ${user.email} is already an administrator. (Nothing was changed.)`);
      // Report success.
      return 0;
    }
    // A regular account with that email exists, so nothing was changed.
    console.error(`${user.email} already exists as a regular account, so nothing was changed.`);
    // Explain how to promote it.
    console.error('If you want to make that existing account an administrator, run: npm run seed:admin -- --promote');
    // Report failure.
    return 1;
  } catch (err) {
    // Say what went wrong.
    console.error(`Could not create the administrator: ${err.message}`);
    // Report failure.
    return 1;
  } finally {
    // Always close the connection.
    await disconnectDatabase();
  }
}

// Run it, then stop the program with its result code.
main().then((code) => process.exit(code));
