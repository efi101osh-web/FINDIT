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
// Load the rules for what each administrator request must contain.
const { adminListItemsQuery, adminItemStatusSchema, adminListUsersQuery, adminUpdateUserSchema } = require('../validators/adminValidators');
// Load the rules for the claim review requests.
const { adminListClaimsQuery, adminReviewClaimSchema } = require('../validators/claimValidators');

// Builds the /admin routes.
function createAdminRoutes({ controller, authenticate }) {
  // Create an empty router for them.
  const router = Router();
  // Every route below needs a login AND the administrator role. The role comes from the database
  // record that `authenticate` loads, never from anything the caller sent.
  router.use(authenticate, authorize('admin'));
  // GET /admin/overview: the headline numbers.
  router.get('/overview', controller.overview);
  // GET /admin/items: every report, closed ones included.
  router.get('/items', validate({ query: adminListItemsQuery }), controller.listItems);
  // PATCH /admin/items/:id/status: close a report or open it again.
  router.patch('/items/:id/status', validate({ params: idParams, body: adminItemStatusSchema }), controller.setItemStatus);
  // GET /admin/users: list and search accounts.
  router.get('/users', validate({ query: adminListUsersQuery }), controller.listUsers);
  // PATCH /admin/users/:id: suspend, reactivate or change the role of an account.
  router.patch('/users/:id', validate({ params: idParams, body: adminUpdateUserSchema }), controller.updateUser);
  // GET /admin/claims: the claim review queue.
  router.get('/claims', validate({ query: adminListClaimsQuery }), controller.listClaims);
  // GET /admin/claims/:id: one claim next to the found report's private details.
  router.get('/claims/:id', validate({ params: idParams }), controller.getClaim);
  // PATCH /admin/claims/:id/review: approve or reject a claim.
  router.patch('/claims/:id/review', validate({ params: idParams, body: adminReviewClaimSchema }), controller.reviewClaim);
  // Hand the finished router back.
  return router;
}

// Make this builder available to other files.
module.exports = createAdminRoutes;
