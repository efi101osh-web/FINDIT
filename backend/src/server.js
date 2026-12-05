// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Starts the server. Run with `npm start` (or `npm run dev` to auto-restart on changes).
//
// Order of events: load settings -> connect to the database -> start listening.
// If any step fails, the server stops and explains what to fix.

// Load the function that reads and checks the settings.
const { loadConfigFromProcess } = require('./config/env');
// Load the database helpers.
const {
  connectDatabase,
  disconnectDatabase,
  attachConnectionLogging,
  describeConnectionError,
} = require('./config/db');
// Load the helper that waits for the database indexes.
const { initModels } = require('./models');
// Load the function that builds the web application.
const { createApp } = require('./app');
// Load the helper that sets the connection timeouts.
const { configureServer } = require('./utils/configureServer');
// Load the helper that finds this computer's local-network addresses.
const { lanAddresses } = require('./utils/lanAddresses');

// Prints a message and stops the program.
function stopWithMessage(lines) {
  // Print every line of the message.
  console.error(lines.join('\n'));
  // Stop the program; 1 means something went wrong.
  process.exit(1);
}

// Starts everything, in order.
async function main() {
  // 1. Settings. Reported in plain words instead of as a long technical error.
  let config;
  // Try to read and check the settings.
  try {
    // Read the settings from the environment.
    config = loadConfigFromProcess();
  } catch (err) {
    // The settings are wrong: stop with a plain explanation.
    return stopWithMessage([
      `Settings problem: ${err.message}`,
      'Fix it in backend/.env (see backend/.env.example), then start the server again.',
    ]);
  }

  // A database address is required.
  if (!config.mongodbUri) {
    // Stop and say how to fix it.
    return stopWithMessage([
      'Settings problem: MONGODB_URI is not set.',
      'The server needs a database. Follow documentation/SETUP_GUIDE.md Part 3, then put the',
      'connection string in backend/.env as MONGODB_URI=..., and start the server again.',
    ]);
  }

  // A token-signing key is required.
  if (!config.jwtSecret) {
    // Stop and say how to fix it.
    return stopWithMessage([
      'Settings problem: JWT_SECRET is not set.',
      'It is the secret key that signs login tokens. Generate one with: npm run make:secret',
      'then put it in backend/.env as JWT_SECRET=... and start the server again.',
    ]);
  }

  // 2. Database.
  try {
    // Connect to MongoDB, giving up after the configured wait.
    await connectDatabase({ uri: config.mongodbUri, dbName: config.dbName, serverSelectionTimeoutMS: config.dbTimeoutMs });
  } catch (err) {
    // Stop with a plain-English explanation of what is probably wrong.
    return stopWithMessage([describeConnectionError(err, config.mongodbUri)]);
  }
  // Wait until the database has built its indexes (the "unique email" rule depends on one).
  await initModels();
  // Start printing messages if the connection drops or returns.
  const detachConnectionLogging = attachConnectionLogging();
  // Tell the user the database is connected.
  console.log(`Connected to MongoDB (database "${config.dbName}").`);

  // 3. Web server.
  // Build the web application from the settings.
  const app = createApp(config);
  // Start listening on the port, with the connection timeouts applied.
  const server = configureServer(app.listen(config.port));

  // When the server starts listening, print where to find it.
  server.once('listening', () => {
    // Say it is running and in which mode.
    console.log(`FINDIT API is running (${config.nodeEnv} mode).`);
    // Show where to check that it is alive.
    console.log(`Health check: http://localhost:${config.port}/api/v1/health`);
    // Say whether photo upload is switched on (it needs the CLOUDINARY_ settings in backend/.env).
    console.log(config.cloudName ? `Photo upload: on (Cloudinary cloud "${config.cloudName}").` : 'Photo upload: off (no CLOUDINARY_ settings in backend/.env).');
    // Show where a PHONE can reach the server: the laptop's addresses on the local network.
    const phoneAddresses = lanAddresses();
    // The laptop has at least one network address.
    if (phoneAddresses.length > 0) {
      // Explain what to do with them.
      console.log('To check from your phone, open Chrome on it and type one of these (use the one for your Wi-Fi or hotspot):');
      // Print each one, with the name of the connection it belongs to.
      for (const { name, address } of phoneAddresses) console.log(`  http://${address}:${config.port}/api/v1/health   (${name})`);
    }
    // Say how to stop it.
    console.log('Press Ctrl+C to stop.');
  });

  // If the server cannot start, explain why.
  server.once('error', (err) => {
    // Another program already uses the port.
    if (err.code === 'EADDRINUSE') {
      // Say how to fix it.
      console.error(
        `Port ${config.port} is already in use. Stop the other program using it, ` +
          'or set a different PORT in backend/.env.'
      );
    } else {
      // Any other problem: show the message.
      console.error('The server could not start:', err.message);
    }
    // Stop the program; something went wrong.
    process.exit(1);
  });

  // Stop cleanly when you press Ctrl+C or the host asks the process to end:
  // stop accepting requests, close the database connection, then exit.
  function shutdown(signal) {
    // Say that shutting down has begun.
    console.log(`\n${signal} received. Shutting down...`);
    // Stop reporting a lost connection, because closing the database on purpose is not a loss.
    detachConnectionLogging(); // closing the database on purpose is not a "lost connection"
    // Stop accepting new requests, then run this when finished.
    server.close(async () => {
      // Close the database connection,
      try {
        // Close it.
        await disconnectDatabase();
      } finally {
        // and then stop the program cleanly (0 means success).
        process.exit(0);
      }
    });
  }
  // Ctrl+C asks the program to shut down tidily.
  process.on('SIGINT', () => shutdown('SIGINT'));
  // So does a request from the hosting system.
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  // There is nothing to hand back.
  return undefined;
}

// Run everything; any unexpected error is printed and stops the program.
main().catch((err) => {
  // Print what went wrong.
  console.error('The server could not start:', err.message);
  // Stop the program; something went wrong.
  process.exit(1);
});
