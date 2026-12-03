// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// The single place where every error ends up. Whatever goes wrong, the caller
// gets the standard error format, and never a stack trace or internal detail
// (see documentation/API_CONTRACT.md section 1.2 and SECURITY_PLAN.md S-20).
//
// Express recognises an error handler by it having exactly four parameters,
// so `next` must stay in the signature even though it is rarely used.
//
// Handles: errors we throw on purpose (ApiError: validation, login, permission,
// conflict...), bad JSON, oversized bodies, and unexpected failures.

// Load the error type used for planned errors.
const ApiError = require('../utils/ApiError');

// Sends an error reply in the standard format.
function send(res, status, code, message, details) {
  // Start with the error code and message.
  const error = { code, message };
  // Add the list of problem fields when there is one.
  if (details) error.details = details;
  // Send the reply with the matching HTTP status.
  res.status(status).json({ success: false, error });
}

/** Builds the handler. `config.isTest` silences error logging during automated tests. */
function createErrorHandler(config) {
  // The handler Express calls whenever something goes wrong.
  // eslint-disable-next-line no-unused-vars
  return function errorHandler(err, req, res, next) {
    // If the response has already started, the only safe option is to let Express close it.
    if (res.headersSent) {
      // Pass the error on to Express's default handling.
      return next(err);
    }

    // Errors we throw on purpose; their message is written to be shown to users.
    if (err instanceof ApiError) {
      // Send it with its own status, code and message.
      return send(res, err.status, err.code, err.message, err.details);
    }

    // Errors raised by Express's JSON body reader.
    if (err && err.type === 'entity.parse.failed') {
      // Reply 400: the body is not valid JSON.
      return send(res, 400, 'VALIDATION_ERROR', 'The request body is not valid JSON.');
    }
    // The body was bigger than the limit.
    if (err && err.type === 'entity.too.large') {
      // Reply 413 (Payload Too Large).
      return send(res, 413, 'PAYLOAD_TOO_LARGE', 'The request body is too large.');
    }
    // Any other mistake by the caller becomes a general 400.
    if (err && err.status >= 400 && err.status < 500) {
      // Reply 400 without technical detail.
      return send(res, 400, 'VALIDATION_ERROR', 'The request could not be understood.');
    }

    // Anything else is a bug on our side. Log it for the developer (the server
    // log is private), but tell the caller nothing about it.
    if (!config.isTest) {
      // Print the full error in the private server log.
      console.error(err);
    }
    // Reply with a vague 500 so nothing internal leaks.
    return send(res, 500, 'INTERNAL_ERROR', 'Something went wrong on the server.');
  };
}

// Make this builder available to other files.
module.exports = createErrorHandler;
