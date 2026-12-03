// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Load Express's router, which groups URLs together.
const { Router } = require('express');
// Load the check that validates request input.
const validate = require('../middleware/validate');
// Load the rules for profile and password changes.
const { updateProfileSchema, changePasswordSchema } = require('../validators/userValidators');

// Builds the /users routes.
function createUserRoutes({ controller, authenticate }) {
  // Create an empty router for them.
  const router = Router();
  // GET /users/me: my profile.
  router.get('/me', authenticate, controller.me);
  // PATCH /users/me: change my profile details.
  router.patch('/me', authenticate, validate({ body: updateProfileSchema }), controller.updateMe);
  // PATCH /users/me/password: change my password.
  router.patch('/me/password', authenticate, validate({ body: changePasswordSchema }), controller.changePassword);
  // Hand the finished router back.
  return router;
}

// Make this builder available to other files.
module.exports = createUserRoutes;
