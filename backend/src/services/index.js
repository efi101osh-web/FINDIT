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
// Load the administrator service.
const createAdminService = require('./adminService');
// Load the claim service.
const createClaimService = require('./claimService');
// Load the image service.
const { createImageService } = require('./imageService');

// Builds every service in one place.
function createServices(config, { fetchImpl } = {}) {
  // Password scrambling and checking, at the configured cost.
  const passwords = createPasswordService({ rounds: config.bcryptRounds });
  // Making and checking login tokens, with the secret and lifetime.
  const tokens = createTokenService({ secret: config.jwtSecret, expiresIn: config.jwtExpiresIn });
  // The photo service (Cloudinary). Tests pass a pretend fetch so nothing real is uploaded.
  const images = createImageService({ config, fetchImpl });
  // The report service, built first because the administrator service shows reports through it.
  const items = createItemService({ images });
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
    // Checking and storing photos.
    images,
    // Lost and found reports.
    items,
    // Administrator actions: numbers, every report, and accounts.
    admin: createAdminService({ items }),
    // Ownership claims on found reports (the claimant's side and the administrator's review).
    claims: createClaimService({ items }),
  };
}

// Make this builder available to other files.
module.exports = createServices;
