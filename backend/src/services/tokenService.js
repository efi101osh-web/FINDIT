// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Login tokens (JWT = JSON Web Token): a signed "ticket" the app shows with every request.
//
// What is inside: ONLY the user's id (the "subject"), when it was issued and when it expires.
// Deliberately NOT inside: the role or account status. Those are read from the database on every
// request, so suspending someone or changing their role takes effect immediately.
//
// The signature is made with JWT_SECRET. Anyone who changes the token, or signed it with a
// different key, fails verification. We pin the algorithm (HS256) so an attacker cannot ask us
// to "verify" with a weaker one, such as the notorious "none" algorithm.

// Load the library that signs and checks login tokens.
const jwt = require('jsonwebtoken');
// Load Mongoose, used here to check that an id looks valid.
const mongoose = require('mongoose');
// Load the error type used to refuse a request.
const ApiError = require('../utils/ApiError');

// The one signing method we accept.
const ALGORITHM = 'HS256';
// A label on every token saying who made it.
const ISSUER = 'findit-api';

// Builds the token helper from the signing secret and the lifetime.
function createTokenService({ secret, expiresIn }) {
  // Refuse to work without a secret.
  if (!secret) {
    // Stop with a clear message.
    throw new Error('JWT_SECRET is required to create the token service.');
  }

  // Hand back the token actions.
  return {
    // Tell callers how long a token lasts.
    expiresIn,

    // Make a new signed token for one user.
    issue(userId) {
      // The token holds only the user's id, signed, with an expiry and issuer.
      return jwt.sign({}, secret, { algorithm: ALGORITHM, expiresIn, issuer: ISSUER, subject: String(userId) });
    },

    /** Returns the user id inside a valid token. Throws ApiError 401 for anything wrong. */
    verify(token) {
      // Will hold the token's contents.
      let payload;
      // Check the signature, the signing method, the issuer and the expiry.
      try {
        // Open the token; this throws if anything is wrong.
        payload = jwt.verify(token, secret, { algorithms: [ALGORITHM], issuer: ISSUER });
      } catch (err) {
        // A token that has run out of time.
        if (err && err.name === 'TokenExpiredError') {
          // Ask them to log in again.
          throw ApiError.unauthenticated('Your session has expired. Please log in again.');
        }
        // Any other fault (forged, damaged, wrong issuer) is just "not valid".
        throw ApiError.unauthenticated('Your login is not valid. Please log in again.');
      }
      // The token must name a valid user id.
      if (!payload.sub || !mongoose.isValidObjectId(payload.sub)) {
        // A token without a proper user id is not valid.
        throw ApiError.unauthenticated('Your login is not valid. Please log in again.');
      }
      // Hand back the user id.
      return String(payload.sub);
    },
  };
}

// Make this builder available to other files.
module.exports = createTokenService;
