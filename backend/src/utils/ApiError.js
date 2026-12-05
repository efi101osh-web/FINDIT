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
    // Remember the details.
    this.details = details; // only used for validation errors: [{ field, message }]
  }

  // 400: the request had invalid input.
  static validation(details, message = 'Some fields are invalid.') {
    // Build the error.
    return new ApiError(400, 'VALIDATION_ERROR', message, details);
  }

  // 401: the caller is not logged in.
  static unauthenticated(message = 'Please log in to continue.') {
    // Build the error.
    return new ApiError(401, 'UNAUTHENTICATED', message);
  }

  // 401: wrong email or password.
  static invalidCredentials() {
    // One message for both "no such email" and "wrong password" on purpose.
    return new ApiError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
  }

  // 403: the account is suspended.
  static accountSuspended() {
    // Build the error.
    return new ApiError(403, 'ACCOUNT_SUSPENDED', 'This account has been suspended. Please contact the administrators.');
  }

  // 403: logged in, but not allowed to do this.
  static forbidden(message = 'You are not allowed to do that.') {
    // Build the error.
    return new ApiError(403, 'FORBIDDEN', message);
  }

  // 404: there is no such thing.
  static notFound(message = 'Not found.') {
    // Build the error.
    return new ApiError(404, 'NOT_FOUND', message);
  }

  // 409: that status change is not allowed.
  static invalidTransition(message) {
    // Build the error.
    return new ApiError(409, 'INVALID_STATE_TRANSITION', message);
  }

  // 409: the request clashes with existing data.
  static conflict(message, details) {
    // Build the error.
    return new ApiError(409, 'CONFLICT', message, details);
  }

  // 429: too many requests.
  // The uploaded photo is bigger than the limit.
  static payloadTooLarge(message = 'That photo is too large. Please choose one under 5 MB.') {
    // 413 means "the request is too big".
    return new ApiError(413, 'PAYLOAD_TOO_LARGE', message);
  }

  // The uploaded file is not a photo we accept.
  static unsupportedMediaType(message = 'Please choose a JPEG, PNG or WebP photo.') {
    // 415 means "we do not accept this kind of file".
    return new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', message);
  }

  // The photo service (Cloudinary) is not set up, or did not accept the photo.
  static uploadUnavailable(message = 'Photo upload is not set up on this server.') {
    // 503 means "this service is not available right now".
    return new ApiError(503, 'UPLOADS_UNAVAILABLE', message);
  }

  // Cloudinary answered with an error or could not be reached.
  static uploadFailed(message = 'The photo could not be saved. Please try again.') {
    // 502 means "a service we depend on failed".
    return new ApiError(502, 'UPLOAD_FAILED', message);
  }

  // 429: too many requests.
  static rateLimited(message = 'Too many requests. Please wait a while and try again.') {
    // Build the error.
    return new ApiError(429, 'RATE_LIMITED', message);
  }
}

// Make the error type available to other files.
module.exports = ApiError;
