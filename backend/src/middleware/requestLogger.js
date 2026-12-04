// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// A very small "what just happened" log for the server window, used while you develop.
// It prints ONE line per request, for example:
//   POST /api/v1/uploads/images 201 842ms
// or, when the phone gave up before the server could answer:
//   POST /api/v1/uploads/images CONNECTION DROPPED before a reply (3120ms)
//
// What it never prints: passwords, login tokens, request bodies, headers, the part of the
// address after "?" (search words), or who sent the request. Only the kind of request, the
// path, the result and how long it took.

// Builds the logger. `write` and `now` can be swapped by tests.
function createRequestLogger({ write = console.log, now = Date.now } = {}) {
  // Hand back the middleware that Express runs for every request.
  return function requestLogger(req, res, next) {
    // Note when the request arrived.
    const started = now();
    // Keep only the path: cut everything from "?" onwards.
    const path = String(req.originalUrl || req.url || '').split('?')[0];
    // Remember whether the server managed to send a reply.
    let replied = false;
    // When the reply has been sent, print one line with the result.
    res.on('finish', () => {
      // A reply was sent.
      replied = true;
      // Print the kind of request, the path, the status number and the time taken.
      write(`${req.method} ${path} ${res.statusCode} ${now() - started}ms`);
    });
    // When the connection closes without a reply, the phone gave up or the network broke.
    res.on('close', () => {
      // Only report it when no reply had been sent.
      if (!replied) write(`${req.method} ${path} CONNECTION DROPPED before a reply (${now() - started}ms)`);
    });
    // Carry on to the next step.
    next();
  };
}

// Make the builder available to other files.
module.exports = createRequestLogger;
