// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Helper that sends the standard success reply.
const { sendSuccess } = require('../utils/respond');

// Builds the administrator handlers; `admin` is the administrator service and `claims` the claim service.
function createAdminController({ admin, claims }) {
  // Hand back the request handlers.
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
    // GET /admin/claims: the claim review queue.
    async listClaims(req, res) {
      // Fetch one page of claim rows and the paging details.
      const { claims: rows, meta } = await claims.listForAdmin(req.user, req.valid.query);
      // Reply with the rows and the paging details.
      sendSuccess(res, rows, { meta });
    },
    // GET /admin/claims/:id: one claim in full, next to the found report.
    async getClaim(req, res) {
      // Reply with the claim, the claimant, the found report and the count of other waiting claims.
      sendSuccess(res, await claims.getForAdmin(req.user, req.valid.params.id));
    },
    // PATCH /admin/claims/:id/review: approve or reject a claim.
    async reviewClaim(req, res) {
      // Make the decision, then reply with the claim and the report's new status.
      sendSuccess(res, await claims.review(req.user, req.valid.params.id, req.valid.body));
    },
  };
}

// Make this builder available to other files.
module.exports = createAdminController;
