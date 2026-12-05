// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Rate limiting: slows down anyone who makes too many requests, which stops password guessing
// and floods. Counted in memory (fine for one server process). The numbers are in
// documentation/API_CONTRACT.md section 1.6 and can be changed in backend/.env.
//
// Three limiters:
//   global   every endpoint, per IP address
//   login    FAILED logins only, per IP address AND email together. One student mistyping a
//            password cannot lock out others who share the same Wi-Fi address, and a correct
//            login never uses up the budget
//   register every sign-up request, per IP address (stops floods of fake accounts)

// Load the rate-limiting library.
const rateLimit = require('express-rate-limit');
// Load its helper that turns an IP address into a safe counting key.
const { ipKeyGenerator } = require('express-rate-limit');
// Load the error type used to refuse a request.
const ApiError = require('../utils/ApiError');

// The default limits (they can be changed in backend/.env).
const DEFAULTS = {
  windowMs: 15 * 60 * 1000, // 15 minutes
  globalMax: 600, // requests per IP per window
  loginFailuresMax: 10, // failed logins per IP+email per window
  registerMax: 20, // sign-up requests per IP per hour
  // How long the sign-up counter lasts: one hour.
  registerWindowMs: 60 * 60 * 1000,
  uploadMax: 20, // photo uploads per person per hour
  claimMax: 10, // claims per person per day
  // How long the claim counter lasts: one day.
  claimWindowMs: 24 * 60 * 60 * 1000,
};

/** The email typed into a login form, cleaned the same way the login itself cleans it. */
function emailOf(req) {
  // Take the email field from the request body, if there is one.
  const email = req.body && req.body.email;
  // Clean it the same way login does; empty if it is not text.
  return typeof email === 'string' ? email.trim().toLowerCase().slice(0, 254) : '';
}

// Builds the three limiters; tests may pass different numbers.
function createRateLimiters(overrides = {}) {
  // Use the defaults unless something overrides them.
  const options = { ...DEFAULTS, ...overrides };

  // Settings shared by all three limiters.
  const common = {
    standardHeaders: 'draft-7', // tells well-behaved clients how many requests they have left
    // Do not send the old-style limit headers.
    legacyHeaders: false,
    // Reply in our standard error format instead of the library's plain text.
    handler: (req, res, next) => next(ApiError.rateLimited()),
  };

  // Hand back the three limiters.
  return {
    // The overall limit on every API request, per address.
    global: rateLimit({ ...common, windowMs: options.windowMs, limit: options.globalMax }),
    // The limit on failed logins, per address and email together.
    login: rateLimit({
      // Start from the shared settings.
      ...common,
      // The counting period (15 minutes by default).
      windowMs: options.windowMs,
      // How many failures are allowed in that period.
      limit: options.loginFailuresMax,
      skipSuccessfulRequests: true, // only failures (status 400 and up) are counted
      // Count per address and email together.
      keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${emailOf(req)}`,
    }),
    // The limit on sign-up requests, per address, per hour.
    register: rateLimit({ ...common, windowMs: options.registerWindowMs, limit: options.registerMax }),
    // Photo uploads: counted per logged-in person (the route runs after the login check).
    upload: rateLimit({
      ...common,
      windowMs: options.registerWindowMs,
      limit: options.uploadMax,
      keyGenerator: (req) => (req.user ? String(req.user._id) : ipKeyGenerator(req.ip)),
    }),
    // Claims: counted per logged-in person (the route runs after the login check), per day.
    claim: rateLimit({
      ...common,
      windowMs: options.claimWindowMs,
      limit: options.claimMax,
      keyGenerator: (req) => (req.user ? String(req.user._id) : ipKeyGenerator(req.ip)),
    }),
  };
}

// Make this builder available to other files.
module.exports = createRateLimiters;
