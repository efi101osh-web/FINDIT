// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Load Express's router, which groups URLs together.
const { Router } = require('express');
// Load the check that validates request input.
const validate = require('../middleware/validate');
// Load the check that only lets certain roles through.
const authorize = require('../middleware/authorize');
// Load the rule for the id in the URL.
const { idParams } = require('../validators/itemValidators');
// Load the rules for what each claim request must contain.
const { createClaimSchema, listMyClaimsQuery } = require('../validators/claimValidators');
// Load the names of the roles.
const { ROLES } = require('../config/constants');

// Builds the /claims routes.
function createClaimRoutes({ controller, authenticate, limiters }) {
  // Create an empty router for them.
  const router = Router();
  // Every route below needs a login AND the plain `user` role (staff accounts cannot claim).
  // The role comes from the database record that `authenticate` loads, never from the request.
  router.use(authenticate, authorize(ROLES.USER));
  // POST /claims: make a claim (limited per person per day).
  router.post('/', limiters.claim, validate({ body: createClaimSchema }), controller.create);
  // GET /claims/mine: my claims. `/mine` MUST come before `/:id`, or "mine" would be read as an id.
  router.get('/mine', validate({ query: listMyClaimsQuery }), controller.listMine);
  // GET /claims/:id: one of my claims.
  router.get('/:id', validate({ params: idParams }), controller.get);
  // PATCH /claims/:id/withdraw: take back a claim that is still waiting.
  router.patch('/:id/withdraw', validate({ params: idParams }), controller.withdraw);
  // Hand the finished router back.
  return router;
}

// Make this builder available to other files.
module.exports = createClaimRoutes;
