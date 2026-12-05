// The shape of every failure from the server (documentation/API_CONTRACT.md section 1.2):
// a readable message, an HTTP status, a short code, and (for 400s) which fields were wrong.
// The client also makes one for problems that never reach the server (no connection, too slow),
// with `status` 0 and the code NETWORK or TIMEOUT, so every screen handles failures the same way.

// A custom error type that carries everything the server said about a failure.
export class ApiError extends Error {
  // Build the error from a message and optional extra details.
  constructor(message, { status = 0, code = 'UNKNOWN', details = [], retryAfterSeconds = null } = {}) {
    // Store the readable message in the usual way.
    super(message);
    // Name this kind of error so it is easy to recognise.
    this.name = 'ApiError';
    // Remember the HTTP status (0 when the server was never reached).
    this.status = status;
    // Remember the short code that names the kind of failure.
    this.code = code;
    // Remember the details of each wrong field.
    this.details = details; // [{ field, message }]
    // Remember how long to wait, when the server said so.
    this.retryAfterSeconds = retryAfterSeconds; // set when the server says "wait this long" (HTTP 429)
  }
}
