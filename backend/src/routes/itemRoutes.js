// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Load Express's router, which groups URLs together.
const { Router } = require('express');
// Load the check that validates request input.
const validate = require('../middleware/validate');
// Load the rules for what each report request must contain.
const { createItemSchema, updateItemSchema, closeItemSchema, idParams, listMineQuery, listItemsQuery } = require('../validators/itemValidators');

// Builds the /items routes.
function createItemRoutes({ controller, authenticate }) {
  // Create an empty router for them.
  const router = Router();
  // Everything here needs a login. `/mine` MUST come before `/:id`, or "mine" would be read as an id.
  router.post('/', authenticate, validate({ body: createItemSchema }), controller.create);
  // GET /items: browse and search every active report.
  router.get('/', authenticate, validate({ query: listItemsQuery }), controller.list);
  // GET /items/mine: only my own reports.
  router.get('/mine', authenticate, validate({ query: listMineQuery }), controller.listMine);
  // GET /items/:id: one report.
  router.get('/:id', authenticate, validate({ params: idParams }), controller.get);
  // PATCH /items/:id: edit my own report.
  router.patch('/:id', authenticate, validate({ params: idParams, body: updateItemSchema }), controller.update);
  // PATCH /items/:id/close: close my own report.
  router.patch('/:id/close', authenticate, validate({ params: idParams, body: closeItemSchema }), controller.close);
  // Hand the finished router back.
  return router;
}

// Make this builder available to other files.
module.exports = createItemRoutes;
