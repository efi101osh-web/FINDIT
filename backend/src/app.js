// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Builds the Express application: which middleware runs, and in what order.
// It does NOT start listening on a port (server.js does that), and it does NOT
// connect to the database. Keeping those apart lets the automated tests build
// an app with whatever settings they want, without a network port.

// Load Express, the web framework.
const express = require('express');
// Load Helmet, which adds safety headers to every reply.
const helmet = require('helmet');
// Load the rule for which websites may call the API from a browser.
const createCors = require('./middleware/cors');
// Load the one-line-per-request log used while developing.
const createRequestLogger = require('./middleware/requestLogger');
// Load the list of all API routes.
const createRoutes = require('./routes');
// Load the business-logic services.
const createServices = require('./services');
// Load the check that finds out who is logged in.
const createAuthenticate = require('./middleware/authenticate');
// Load the limits on how fast one address may send requests.
const createRateLimiters = require('./middleware/rateLimiters');
// Load the reply for URLs that do not exist.
const notFound = require('./middleware/notFound');
// Load the one place where every error becomes a tidy reply.
const createErrorHandler = require('./middleware/errorHandler');

/**
 * `options.rateLimits` lets tests use different limits (see middleware/rateLimiters.js).
 * The real server uses the defaults, or the values set in backend/.env.
 */
function createApp(config, options = {}) {
  // Refuse to build the app without a secret for signing login tokens.
  if (!config.jwtSecret) {
    // Stop with a clear message that says how to fix it.
    throw new Error('JWT_SECRET is required to build the app. Generate one with: npm run make:secret');
  }
  // Create the Express application object.
  const app = express();
  // Build the services (the business logic) from the settings.
  const services = createServices(config, { fetchImpl: options.fetchImpl });
  // Build the request limiters; tests may override the limits.
  const limiters = createRateLimiters({ ...config.rateLimits, ...options.rateLimits });

  // Do not tell the world which framework we use.
  app.disable('x-powered-by');

  // While developing, print one line per request in the server window (see middleware/requestLogger.js).
  if (config.nodeEnv === 'development') app.use(createRequestLogger({ write: options.requestLog }));

  // Security headers that make browsers safer (stops clickjacking, MIME sniffing, etc.).
  app.use(helmet());

  // Which websites may call us from a browser (see middleware/cors.js).
  app.use(createCors(config.corsOrigins));

  // Read JSON request bodies, refusing anything over 100 kB.
  app.use(express.json({ limit: '100kb' }));

  // Slow down floods from any single address (before anything else does real work).
  app.use('/api/v1', limiters.global);

  // All API routes live under /api/v1 (see documentation/API_CONTRACT.md).
  app.use('/api/v1', createRoutes({ services, authenticate: createAuthenticate(services), limiters }));

  // Order matters: these two must come last.
  app.use(notFound);
  // Any error from the routes ends up here and becomes a tidy reply.
  app.use(createErrorHandler(config));

  // Hand the finished app to the caller (the server or a test).
  return app;
}

// Make createApp available to other files.
module.exports = { createApp };
