// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Load Express's router, which groups URLs together.
const { Router } = require('express');
// Load the check that validates request input.
const validate = require('../middleware/validate');
// Load the rules for what sign-up and login must contain.
const { registerSchema, loginSchema } = require('../validators/authValidators');

// Builds the /auth routes.
function createAuthRoutes({ controller, authenticate, limiters }) {
  // Create an empty router for them.
  const router = Router();
  // POST /auth/register: limit attempts, check the body, then create the account.
  router.post('/register', limiters.register, validate({ body: registerSchema }), controller.register);
  // POST /auth/login: limit attempts, check the body, then log in.
  router.post('/login', limiters.login, validate({ body: loginSchema }), controller.login);
  // GET /auth/me: needs a valid login.
  router.get('/me', authenticate, controller.me);
  // Hand the finished router back.
  return router;
}

// Make this builder available to other files.
module.exports = createAuthRoutes;
