// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// CORS ("cross-origin resource sharing") decides which WEBSITES are allowed to call
// this API from inside a browser. Only the admin dashboard needs this.
//
// What it does NOT do: it is not a login system and it does not stop other programs.
// The mobile app, Postman and curl do not use CORS at all. Real protection against
// misuse comes from authentication and permissions (Stage 4 onwards).
//
// Rules here:
//   * a request with no Origin header (mobile app, Postman, curl): allowed through
//   * an Origin on our allow-list: the browser is told it may read the reply
//   * any other Origin: no permission headers are sent, so the browser blocks it

// Load the CORS library.
const cors = require('cors');

// Builds the CORS rule from the list of allowed websites.
function createCors(allowedOrigins) {
  // Configure the library.
  return cors({
    // Decide, for each request, whether its website is allowed.
    origin(origin, callback) {
      // Allow it when there is no Origin (apps, Postman) or the Origin is on the list.
      callback(null, !origin || allowedOrigins.includes(origin));
    },
    // Only these kinds of request are allowed from browsers.
    methods: ['GET', 'POST', 'PATCH'],
    // Only these request headers are allowed from browsers.
    allowedHeaders: ['Content-Type', 'Authorization'],
    // Browsers may remember this answer for 10 minutes.
    maxAge: 600,
  });
}

// Make this builder available to other files.
module.exports = createCors;
