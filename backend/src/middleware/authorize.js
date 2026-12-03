// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// "Are you allowed?" Use AFTER `authenticate`:
//
//   router.get('/admin/overview', authenticate, authorize('admin'), controller)
//
// The role checked here comes from the database record loaded by `authenticate`, never from the
// token or from anything the caller sent.

// Load the error type used to refuse a request.
const ApiError = require('../utils/ApiError');

// Builds a check that only lets the listed roles through.
function authorize(...allowedRoles) {
  // The check itself.
  return function checkRole(req, res, next) {
    // Not logged in: refuse (authenticate must run first).
    if (!req.user) throw ApiError.unauthenticated();
    // Logged in but with the wrong role: refuse with 403.
    if (!allowedRoles.includes(req.user.role)) throw ApiError.forbidden();
    // Allowed: let the request carry on.
    next();
  };
}

// Make this builder available to other files.
module.exports = authorize;
