// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Builds every service from the settings it needs, in one place.

// Load the password service.
const createPasswordService = require('./passwordService');
// Load the token service.
const createTokenService = require('./tokenService');
// Load the sign-up and login service.
const createAuthService = require('./authService');
// Load the profile service.
const createUserService = require('./userService');
// Load the lost and found report service.
const createItemService = require('./itemService');

// Builds every service in one place.
function createServices(config) {
  // Password scrambling and checking, at the configured cost.
  const passwords = createPasswordService({ rounds: config.bcryptRounds });
  // Making and checking login tokens, with the secret and lifetime.
  const tokens = createTokenService({ secret: config.jwtSecret, expiresIn: config.jwtExpiresIn });
  // Hand back every service by name.
  return {
    // Password scrambling and checking.
    passwords,
    // Making and checking login tokens.
    tokens,
    // Sign-up and login.
    auth: createAuthService({ config, passwords, tokens }),
    // Profile changes and password changes.
    users: createUserService({ passwords }),
    // Lost and found reports.
    items: createItemService(),
  };
}

// Make this builder available to other files.
module.exports = createServices;
