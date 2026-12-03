// What the pretend server's store throws; the pretend server turns it into an HTTP error reply.
export class ApiError extends Error {
  // Build the error from a message and optional status, code and details.
  constructor(message, { status = 500, code = 'UNKNOWN', details = [] } = {}) {
    // Store the message in the usual way.
    super(message);
    // The HTTP status the pretend server replies with.
    this.status = status;
    // The short code that names the kind of failure.
    this.code = code;
    // The field details (used for 400 replies).
    this.details = details;
  }
}
