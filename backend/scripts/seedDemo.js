// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// `npm run seed:demo`: fills your database with two demo accounts and ten example reports, so the app
// has something to show. It never touches anything else.
//
//   npm run seed:demo             add the demo accounts and reports (safe to run again)
//   npm run seed:demo -- --remove delete the demo accounts and their reports, and nothing else
//
// The password for the demo accounts is made up each time and printed ONCE, here in the terminal.

// Load the function that reads and checks the settings.
const { loadConfigFromProcess } = require('../src/config/env');
// Load the database helpers.
const { connectDatabase, disconnectDatabase, describeConnectionError } = require('../src/config/db');
// Load the helper that waits for the database indexes.
const { initModels } = require('../src/models');
// Load the password helper.
const createPasswordService = require('../src/services/passwordService');
// Load the demo data functions.
const { DEMO_ACCOUNTS, seedDemoData, removeDemoData } = require('../src/services/demoDataService');

// Adds or removes the demo data; returns 0 for success or 1 for failure.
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
  // Demo accounts must never be created on a real, live system.
  if (config.nodeEnv === 'production') {
    // Say so.
    console.error('Refusing to add demo data in production mode.');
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

  // Try to do the work.
  try {
    // Wait for the database indexes.
    await initModels();

    // The person asked to remove the demo data.
    if (process.argv.includes('--remove')) {
      // Delete it.
      const { removedUsers, removedItems, removedClaims } = await removeDemoData();
      // Say what was removed.
      console.log(`Removed ${removedUsers} demo account(s), ${removedItems} demo report(s) and ${removedClaims} claim(s) tied to them. No other accounts or reports were deleted.`);
      // Report success.
      return 0;
    }

    // Make the password helper.
    const passwords = createPasswordService({ rounds: config.bcryptRounds });
    // Add the demo data.
    const { createdUsers, createdItems, password } = await seedDemoData({ passwords });
    // Say what was added.
    console.log(`Added ${createdUsers} demo account(s) and ${createdItems} example report(s).`);
    // New accounts were made: show how to log in, once.
    if (password) {
      // Introduce the details.
      console.log('Demo accounts you can log in with in the app (this password is shown only now, so note it down):');
      // List each email.
      for (const account of DEMO_ACCOUNTS) console.log(`  ${account.email}`);
      // Show the password.
      console.log(`  Password: ${password}`);
    } else {
      // Nothing new was made, so the old password still applies.
      console.log('The demo accounts already existed, so their password is unchanged. To get a new one, run: npm run seed:demo -- --remove, then npm run seed:demo');
    }
    // Remind them how to tidy up.
    console.log('When you are done: npm run seed:demo -- --remove');
    // Report success.
    return 0;
  } catch (err) {
    // Say what went wrong.
    console.error(`Could not change the demo data: ${err.message}`);
    // Report failure.
    return 1;
  } finally {
    // Always close the connection.
    await disconnectDatabase();
  }
}

// Run it, then stop the program with its result code.
main().then((code) => process.exit(code));
