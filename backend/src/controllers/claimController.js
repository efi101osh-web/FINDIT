// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Helper that sends the standard success reply.
const { sendSuccess } = require('../utils/respond');

// Builds the claim handlers for ordinary users; `claims` is the claim service.
function createClaimController({ claims }) {
  // Hand back the four request handlers.
  return {
    // POST /claims: make a claim on a found report.
    async create(req, res) {
      // Save the claim, then reply 201 with it in full.
      sendSuccess(res, { claim: await claims.create(req.user, req.valid.body) }, { status: 201 });
    },
    // GET /claims/mine: my own claims.
    async listMine(req, res) {
      // Fetch one page of my claims and the paging details.
      const { claims: rows, meta } = await claims.listMine(req.user, req.valid.query);
      // Reply with the summaries and the paging details.
      sendSuccess(res, rows, { meta });
    },
    // GET /claims/:id: one of my claims, in full.
    async get(req, res) {
      // Reply with the claim.
      sendSuccess(res, { claim: await claims.getMine(req.user, req.valid.params.id) });
    },
    // PATCH /claims/:id/withdraw: take back a claim that is still waiting.
    async withdraw(req, res) {
      // Reply with the withdrawn claim.
      sendSuccess(res, { claim: await claims.withdraw(req.user, req.valid.params.id) });
    },
  };
}

// Make this builder available to other files.
module.exports = createClaimController;
