// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// The exact shape each claim endpoint accepts. Like the other validators these are "strict":
// any field that is not listed is refused. That matters most for claims: nobody can send a
// `status`, a `claimantId` or a `reviewNote` on a new claim and have it obeyed.

// Load Zod, the library that checks the shape of data.
const { z } = require('zod');
// Load the allowed claim statuses.
const { CLAIM_STATUS_LIST } = require('../config/constants');
// Load the small rule builders that the report validators already use.
const { oneOf, text, page, limit } = require('./itemValidators');

// A report's id: 24 hexadecimal characters.
const objectId = (label) => z.string({ error: `${label} must be text.` }).regex(/^[0-9a-fA-F]{24}$/, `${label} is not a valid id.`);

// POST /claims: say which found report is yours, and why.
const createClaimSchema = z.strictObject({
  // The found report being claimed.
  foundItemId: objectId('foundItemId'),
  // Why the person believes it is theirs (10 to 1000 characters).
  explanation: text('Explanation', 10, 1000, { newlines: true }),
  // Details only the owner would know (10 to 2000 characters).
  privateEvidence: text('Private evidence', 10, 2000, { newlines: true }),
});

// GET /claims/mine: my own claims, optionally one status.
const listMyClaimsQuery = z.strictObject({
  // Optional: only claims in this status.
  status: oneOf(CLAIM_STATUS_LIST, 'Status').optional(),
  // Which page of results.
  page,
  // How many results per page.
  limit,
});

// GET /admin/claims: the administrator's queue.
const adminListClaimsQuery = z.strictObject({
  // Optional: only claims in this status.
  status: oneOf(CLAIM_STATUS_LIST, 'Status').optional(),
  // Oldest first by default, so the longest-waiting claims come first.
  sort: oneOf(['oldest', 'newest'], 'Sort').default('oldest'),
  // Which page of results.
  page,
  // How many results per page.
  limit,
});

// PATCH /admin/claims/:id/review: accept or refuse a claim.
const adminReviewClaimSchema = z
  // Only these two fields are accepted.
  .strictObject({
    // The decision: only these two can be chosen by hand (the names used in API_CONTRACT.md 11.6).
    decision: oneOf(['APPROVE', 'REJECT'], 'Decision'),
    // A note the claimant will read: why it was refused, or where to collect the item.
    note: text('Note', 1, 1000, { newlines: true }).optional(),
  })
  // Refusing a claim needs a reason, so the claimant is not left guessing.
  .refine((value) => value.decision !== 'REJECT' || value.note, {
    // Point the problem at the note field.
    path: ['note'],
    // The message shown when the reason is missing.
    error: 'A note is required when rejecting a claim.',
    // Only run this check when nothing else is wrong.
    when: (payload) => payload.issues.length === 0,
  });

// Make these available to other files.
module.exports = { createClaimSchema, listMyClaimsQuery, adminListClaimsQuery, adminReviewClaimSchema };
