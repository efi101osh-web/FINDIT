// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// An error that the API knows how to report to the caller: an HTTP status, a stable
// machine-readable `code`, and a message that is safe to show to a user.
// (The full list of codes is in documentation/API_CONTRACT.md section 1.3.)
// Services throw these; the error handler turns them into the standard JSON reply.

// A planned error that carries an HTTP status, a code and a safe message.
class ApiError extends Error {
  // Create the error with all four parts.
  constructor(status, code, message, details) {
    // Let the normal Error store the message.
    super(message);
    // Label it so logs show what it is.
    this.name = 'ApiError';
    // The HTTP status to reply with.
    this.status = status;
    // The stable code that apps can check.
    this.code = code;
    this.details = details; // only used for validation errors: [{ field, message }]
  }

  // 400: the request had invalid input.
  static validation(details, message = 'Some fields are invalid.') {
    return new ApiError(400, 'VALIDATION_ERROR', message, details);
  }

  // 401: the caller is not logged in.
  static unauthenticated(message = 'Please log in to continue.') {
    return new ApiError(401, 'UNAUTHENTICATED', message);
  }

  // 401: wrong email or password.
  static invalidCredentials() {
    // One message for both "no such email" and "wrong password" on purpose.
    return new ApiError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
  }

  // 403: the account is suspended.
  static accountSuspended() {
    return new ApiError(403, 'ACCOUNT_SUSPENDED', 'This account has been suspended. Please contact the administrators.');
  }

  // 403: logged in, but not allowed to do this.
  static forbidden(message = 'You are not allowed to do that.') {
    return new ApiError(403, 'FORBIDDEN', message);
  }

  // 404: there is no such thing.
  static notFound(message = 'Not found.') {
    return new ApiError(404, 'NOT_FOUND', message);
  }

  // 409: that status change is not allowed.
  static invalidTransition(message) {
    return new ApiError(409, 'INVALID_STATE_TRANSITION', message);
  }

  // 409: the request clashes with existing data.
  static conflict(message, details) {
    return new ApiError(409, 'CONFLICT', message, details);
  }

  // 429: too many requests.
  static rateLimited(message = 'Too many requests. Please wait a while and try again.') {
    return new ApiError(429, 'RATE_LIMITED', message);
  }
}

// Make the error type available to other files.
module.exports = ApiError;
