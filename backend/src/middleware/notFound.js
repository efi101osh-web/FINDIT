// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Runs when no route matched the URL. Replies in the standard error format
// (see documentation/API_CONTRACT.md section 1.2).
// The message deliberately does not repeat the requested URL back to the caller.

// Replies 404 when no route matched the URL.
function notFound(req, res) {
  // Send a 404 in the standard error format.
  res.status(404).json({
    // Marks this as a failed request.
    success: false,
    // Describe the failure.
    error: {
      // A stable code that apps can check.
      code: 'NOT_FOUND',
      // A plain message that does not repeat the URL.
      message: 'The requested endpoint does not exist.',
    },
  });
}

// Make the handler available to other files.
module.exports = notFound;
