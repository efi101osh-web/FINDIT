// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Collects every route group under one router. app.js mounts this at /api/v1, so a route
// declared here as `/health` is reachable at /api/v1/health.

// Load Express's router, which groups URLs together.
const { Router } = require('express');
// Load the health route group.
const healthRoutes = require('./healthRoutes');
// Load the sign-up and login route group.
const createAuthRoutes = require('./authRoutes');
// Load the profile route group.
const createUserRoutes = require('./userRoutes');
// Load the lost and found report route group.
const createItemRoutes = require('./itemRoutes');
// Load the photo upload routes.
const createUploadRoutes = require('./uploadRoutes');
// Load the administrator route group.
const createAdminRoutes = require('./adminRoutes');
// Load the claim route group.
const createClaimRoutes = require('./claimRoutes');
// Load the handler for the lists of allowed values.
const { getOptions } = require('../controllers/metaController');
// Load the sign-up and login handlers.
const createAuthController = require('../controllers/authController');
// Load the profile handlers.
const createUserController = require('../controllers/userController');
// Load the report handlers.
const createItemController = require('../controllers/itemController');
// Load the photo upload handler.
const createUploadController = require('../controllers/uploadController');
// Load the administrator handlers.
const createAdminController = require('../controllers/adminController');
// Load the claim handlers.
const createClaimController = require('../controllers/claimController');

// Builds the single router that holds every API route.
function createRoutes({ services, authenticate, limiters }) {
  // Create the main router.
  const router = Router();
  // /health: server status.
  router.use('/health', healthRoutes);
  // /auth: sign-up, login and who-am-I.
  router.use('/auth', createAuthRoutes({ controller: createAuthController(services), authenticate, limiters }));
  // /users: the signed-in user's own profile.
  router.use('/users', createUserRoutes({ controller: createUserController(services), authenticate }));
  // /items: lost and found reports.
  router.use('/items', createItemRoutes({ controller: createItemController(services), authenticate }));
  // /uploads: photo upload (logged-in people only).
  router.use('/uploads', createUploadRoutes({ controller: createUploadController(services), images: services.images, authenticate, limiters }));
  // /claims: ownership claims on found reports (normal users only).
  router.use('/claims', createClaimRoutes({ controller: createClaimController(services), authenticate, limiters }));
  // /admin: numbers, every report and accounts (administrators only).
  router.use('/admin', createAdminRoutes({ controller: createAdminController(services), authenticate }));
  // /meta/options: lists of allowed values (public).
  router.get('/meta/options', getOptions);
  // Hand the finished router back.
  return router;
}

// Make this builder available to other files.
module.exports = createRoutes;
