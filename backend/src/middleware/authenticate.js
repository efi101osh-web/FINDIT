// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// "Who are you?" Reads the login token from the request, checks it, and loads the user.
//
// The user is loaded from the DATABASE on every request. That is deliberate: if an
// administrator suspends an account or changes a role, it takes effect on the very next request,
// even though the person still holds a token that has not expired.

// Load the User model so we can look the person up in the database.
const User = require('../models/User');
// Load the error type used to refuse a request.
const ApiError = require('../utils/ApiError');
// Load the list of account states (active or suspended).
const { ACCOUNT_STATUSES } = require('../config/constants');

// Pulls the token out of an Authorization header that reads "Bearer" then the token.
function readBearerToken(req) {
  // Read the Authorization header from the request.
  const header = req.headers.authorization;
  // No header, or not text: there is no token.
  if (typeof header !== 'string') return null;
  // Split the header into its words.
  const parts = header.split(' ');
  // Anything other than exactly "Bearer" plus a token is not a token.
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer' || parts[1] === '') return null;
  // Hand back just the token part.
  return parts[1];
}

// Builds the login check; `tokens` is the token service.
function createAuthenticate({ tokens }) {
  // The check that runs before every protected route.
  return async function authenticate(req, res, next) {
    // Find the token in the request.
    const token = readBearerToken(req);
    // No token means the caller is not logged in.
    if (!token) throw ApiError.unauthenticated();

    // Check the token's signature and expiry, and get the user id inside it.
    const userId = tokens.verify(token);
    // Load the person from the database, so changes apply at once.
    const user = await User.findById(userId);
    // No such person any more: the login is not valid.
    if (!user) throw ApiError.unauthenticated('Your login is not valid. Please log in again.');
    // A suspended account is refused even with a valid token.
    if (user.accountStatus !== ACCOUNT_STATUSES.ACTIVE) throw ApiError.accountSuspended();

    // Attach the person to the request for the code that follows.
    req.user = user;
    // Let the request carry on to the next step.
    next();
  };
}

// Make this builder available to other files.
module.exports = createAuthenticate;
