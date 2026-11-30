// The shape of every failure from the server (documentation/API_CONTRACT.md section 1.2):
// a readable message, an HTTP status, a short code, and (for 400s) which fields were wrong.
// The client also makes one for problems that never reach the server (no connection, too slow),
// with `status` 0 and the code NETWORK or TIMEOUT, so every screen handles failures the same way.

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'UNKNOWN', details = [], retryAfterSeconds = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details; // [{ field, message }]
    this.retryAfterSeconds = retryAfterSeconds; // set when the server says "wait this long" (HTTP 429)
  }
}
