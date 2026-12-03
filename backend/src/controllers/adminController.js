// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Helper that sends the standard success reply.
const { sendSuccess } = require('../utils/respond');

// Builds the administrator handlers; `admin` is the administrator service.
function createAdminController({ admin }) {
  // Hand back the five request handlers.
  return {
    // GET /admin/overview: the headline numbers.
    async overview(req, res) {
      // Reply with the numbers and the newest reports.
      sendSuccess(res, await admin.overview(req.user));
    },
    // GET /admin/items: every report, closed ones included.
    async listItems(req, res) {
      // Fetch one page of rows and the paging details.
      const { items, meta } = await admin.listItems(req.user, req.valid.query);
      // Reply with the rows and the paging details.
      sendSuccess(res, items, { meta });
    },
    // PATCH /admin/items/:id/status: close a report or open it again.
    async setItemStatus(req, res) {
      // Make the change, then reply with the full report.
      sendSuccess(res, { item: await admin.setItemStatus(req.user, req.valid.params.id, req.valid.body) });
    },
    // GET /admin/users: list and search accounts.
    async listUsers(req, res) {
      // Fetch one page of accounts and the paging details.
      const { users, meta } = await admin.listUsers(req.valid.query);
      // Reply with the accounts and the paging details.
      sendSuccess(res, users, { meta });
    },
    // PATCH /admin/users/:id: suspend, reactivate or change the role of an account.
    async updateUser(req, res) {
      // Make the change, then reply with the updated account.
      sendSuccess(res, { user: await admin.updateUser(req.user, req.valid.params.id, req.valid.body) });
    },
  };
}

// Make this builder available to other files.
module.exports = createAdminController;
