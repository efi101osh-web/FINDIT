// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Controllers are thin: they receive a request and send a response.
// (Real logic lives in services, added from Stage 4 onwards.)

// Helper that reports whether the database connection is up.
const { getDatabaseState } = require('../config/db');

// GET /api/v1/health
// Lets you (and later the apps) check that the server is alive and whether the
// database connection is up. The HTTP status is 200 even if the database is down,
// because the server itself is alive; the `database` field tells the truth.
function getHealth(req, res) {
  // Always reply 200, because the server itself is alive.
  res.status(200).json({
    // Marks this as a normal (successful) reply.
    success: true,
    // The details of the reply.
    data: {
      // The server is running.
      status: 'ok',
      // The truth about the database connection.
      database: getDatabaseState(),
      // How many seconds the server has been running.
      uptimeSeconds: Math.round(process.uptime()),
      // The current time, so you can see the reply is fresh.
      time: new Date().toISOString(),
    },
  });
}

// Make the handler available to other files.
module.exports = { getHealth };
