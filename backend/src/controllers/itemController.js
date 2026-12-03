// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Helper that sends the standard success reply.
const { sendSuccess } = require('../utils/respond');

// Builds the report handlers; `items` is the report service.
function createItemController({ items }) {
  // Hand back the six request handlers.
  return {
    // POST /items: create a lost or found report.
    async create(req, res) {
      // Create it for the logged-in user, then reply 201 (Created).
      sendSuccess(res, { item: await items.create(req.user, req.valid.body) }, { status: 201 });
    },
    // GET /items: browse and search everyone's active reports.
    async list(req, res) {
      // Fetch one page of reports and the paging details.
      const { items: list, meta } = await items.browse(req.user, req.valid.query);
      // Reply with the list and the paging details.
      sendSuccess(res, list, { meta });
    },
    // GET /items/:id: one report.
    async get(req, res) {
      // Reply with the report, showing only what this viewer may see.
      sendSuccess(res, { item: await items.getById(req.user, req.valid.params.id) });
    },
    // GET /items/mine: only the logged-in user's reports.
    async listMine(req, res) {
      // Fetch one page of my reports and the paging details.
      const { items: list, meta } = await items.listMine(req.user, req.valid.query);
      // Reply with the list and the paging details.
      sendSuccess(res, list, { meta });
    },
    // PATCH /items/:id: edit my own report.
    async update(req, res) {
      // Save the changes (the service checks it is my report), then reply.
      sendSuccess(res, { item: await items.update(req.user, req.valid.params.id, req.valid.body) });
    },
    // PATCH /items/:id/close: close my own report.
    async close(req, res) {
      // Close it (the service checks it is my report), then reply.
      sendSuccess(res, { item: await items.close(req.user, req.valid.params.id, req.valid.body) });
    },
  };
}

// Make this builder available to other files.
module.exports = createItemController;
