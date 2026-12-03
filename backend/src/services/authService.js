// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// The rules for creating accounts and logging in.

// Load the User model.
const User = require('../models/User');
// Load the error type used to refuse a request.
const ApiError = require('../utils/ApiError');
// Load the role and account-status names.
const { ROLES, ACCOUNT_STATUSES } = require('../config/constants');

// MongoDB's error code for "this value already exists in a unique index".
const DUPLICATE_KEY = 11000;

// Builds the sign-up and login logic from its helpers.
function createAuthService({ config, passwords, tokens }) {
  // True when the email's domain is allowed (any domain if no list is set).
  function emailDomainAllowed(email) {
    // No list of allowed domains means every email is fine.
    if (config.allowedEmailDomains.length === 0) return true;
    // Otherwise the part after the @ must be on the list.
    return config.allowedEmailDomains.includes(email.split('@').pop());
  }

  // Makes the reply for a successful sign-up or login.
  function sessionFor(user) {
    // The user, a fresh token and how long it lasts.
    return { user, token: tokens.issue(user._id), expiresIn: tokens.expiresIn };
  }

  // Hand back the two actions.
  return {
    /**
     * Create a regular-user account. The role is NEVER taken from the request: every account
     * made here is a plain `user` (administrators are made by the seed script or by an admin).
     */
    async register({ fullName, email, password, phoneNumber, contactPreference }) {
      // Refuse emails from domains that are not allowed.
      if (!emailDomainAllowed(email)) {
        // Reply 400, pointing at the email field.
        throw ApiError.validation([
          // Tell the person which campus email to use.
          { field: 'email', message: `Please use your campus email address (${config.allowedEmailDomains.join(', ')}).` },
        ]);
      }

      // Scramble the password; only the hash is stored.
      const passwordHash = await passwords.hash(password);
      // Try to save the account.
      try {
        // Create the account in the database.
        const user = await User.create({
          fullName,
          email,
          passwordHash,
          // Always a regular user, whatever the request said.
          role: ROLES.USER,
          // Add the phone number only when one was given.
          ...(phoneNumber !== undefined && { phoneNumber }),
          // Add the contact choice only when one was given.
          ...(contactPreference !== undefined && { contactPreference }),
        });
        // Log them in straight away.
        return sessionFor(user);
      } catch (err) {
        // The database says this email already exists.
        if (err && err.code === DUPLICATE_KEY) {
          // Reply 409 (Conflict) with a clear message.
          throw ApiError.conflict('An account with this email already exists.', [
            { field: 'email', message: 'This email is already registered.' },
          ]);
        }
        // Any other error is a real problem: pass it on.
        throw err;
      }
    },

    /**
     * Check an email and password and return a login token.
     * "No such email" and "wrong password" give the SAME reply and take about the same time.
     * A suspended account is only revealed AFTER the correct password was given, so nobody can
     * learn that an account exists or is suspended without knowing its password.
     */
    async login({ email, password }) {
      // Find the account by email, and ask for the password hash too.
      const user = await User.findOne({ email }).select('+passwordHash');

      // There is no account with this email.
      if (!user) {
        // Do a pretend password check so the reply takes the same time.
        await passwords.verifyAgainstDummy(password);
        // Reply with the same "wrong email or password" error.
        throw ApiError.invalidCredentials();
      }
      // The password does not match.
      if (!(await passwords.verify(password, user.passwordHash))) {
        // Reply with the same error as for an unknown email.
        throw ApiError.invalidCredentials();
      }
      // Correct password, but the account is suspended.
      if (user.accountStatus !== ACCOUNT_STATUSES.ACTIVE) {
        // Tell them the account is suspended.
        throw ApiError.accountSuspended();
      }
      // All good: create the session.
      return sessionFor(user);
    },
  };
}

// Make this builder available to other files.
module.exports = createAuthService;
