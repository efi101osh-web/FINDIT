// What the pretend server's store throws; the pretend server turns it into an HTTP error reply.
export class ApiError extends Error {
  constructor(message, { status = 500, code = 'UNKNOWN', details = [] } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
