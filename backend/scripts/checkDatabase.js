// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// `npm run check:db`: checks that your MongoDB Atlas connection works, WITHOUT starting
// the server. Read-only: it connects, asks the database a harmless question, and disconnects.
// It never prints the connection string or password.

// Load the function that reads and checks the settings.
const { loadConfigFromProcess } = require('../src/config/env');
// Load the database helpers.
const {
  connectDatabase,
  disconnectDatabase,
  inspectDatabase,
  describeConnectionError,
} = require('../src/config/db');

// Runs the connection check; returns 0 for success or 1 for failure.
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
    // Say where to fix it.
    console.error('Fix it in backend/.env (see backend/.env.example).');
    // Report failure.
    return 1;
  }
  // The connection string is missing.
  if (!config.mongodbUri) {
    // Say so.
    console.error('MONGODB_URI is not set in backend/.env.');
    // Say how to create the database.
    console.error('Follow documentation/SETUP_GUIDE.md Part 3 to create the database first.');
    // Report failure.
    return 1;
  }

  // Say that we are connecting, and how long we will wait.
  console.log(`Connecting to MongoDB (waiting up to ${Math.round(config.dbTimeoutMs / 1000)} seconds)...`);
  // Try to connect.
  try {
    // Connect to MongoDB with the configured wait.
    await connectDatabase({ uri: config.mongodbUri, dbName: config.dbName, serverSelectionTimeoutMS: config.dbTimeoutMs });
  } catch (err) {
    // Explain what is probably wrong, with secrets hidden.
    console.error(describeConnectionError(err, config.mongodbUri));
    // Report failure.
    return 1;
  }

  // Ask the database a harmless question.
  try {
    // Read the database name, the server version and the address.
    const info = await inspectDatabase();
    // Report success.
    console.log('SUCCESS: connected to MongoDB.');
    // Show the database name.
    console.log(`  Database name : ${info.databaseName}`);
    // Show the server version.
    console.log(`  Server version: ${info.serverVersion}`);
    // Show the server address.
    console.log(`  Server address: ${info.host}`);
    // Report success to the shell.
    return 0;
  } catch (err) {
    // Explain what went wrong.
    console.error(describeConnectionError(err, config.mongodbUri));
    // Report failure.
    return 1;
  } finally {
    // Always close the connection, whatever happened.
    await disconnectDatabase();
  }
}

// Run the check, then stop the program with its result code.
main().then((code) => process.exit(code));
