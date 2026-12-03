// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// EVERY allowed change of a report's status lives in this one file. Nothing else in the code
// assigns a status without asking here first. A change that is not in the table below is
// refused with 409 INVALID_STATE_TRANSITION. (The same table, in words, is in
// documentation/ARCHITECTURE.md section 7.1, and as a picture in documentation/diagrams.)
//
// "actor" says WHO is making the change:
//   owner   the person who wrote the report
//   admin   an administrator
//   system  the backend itself, reacting to something (a match was found, a claim was approved...)
//
// Only the owner's "close" is used in Stage 5. The rest of the table is here so that later stages
// (matching, claims, recovery) use the same single source of truth.

// Load the error type used to refuse a request.
const ApiError = require('../utils/ApiError');
// Load the status names, nicknamed S to keep the table short.
const { ITEM_STATUSES: S } = require('../config/constants');

// The three kinds of actor that can change a status.
const ACTOR = Object.freeze({ OWNER: 'owner', ADMIN: 'admin', SYSTEM: 'system' });

// `only` limits a change to LOST or FOUND reports. A found item is the one that gets claimed.
const ITEM_TRANSITIONS = Object.freeze([
  // When a possible match is found, an open report becomes a potential match.
  { from: [S.OPEN], to: S.POTENTIAL_MATCH, by: [ACTOR.SYSTEM] },
  // If that possible match is dropped, the report is open again.
  { from: [S.POTENTIAL_MATCH], to: S.OPEN, by: [ACTOR.SYSTEM] },
  // A found item that is claimed goes under verification.
  { from: [S.OPEN, S.POTENTIAL_MATCH], to: S.UNDER_VERIFICATION, by: [ACTOR.SYSTEM], only: 'FOUND' },
  // If the claim is approved, the item may be handed back.
  { from: [S.UNDER_VERIFICATION], to: S.APPROVED_FOR_RETURN, by: [ACTOR.SYSTEM], only: 'FOUND' },
  // If the claim is rejected, the found item is open again.
  { from: [S.UNDER_VERIFICATION], to: S.OPEN, by: [ACTOR.SYSTEM], only: 'FOUND' },
  // When the item is handed back, the found report is returned.
  { from: [S.APPROVED_FOR_RETURN], to: S.RETURNED, by: [ACTOR.SYSTEM], only: 'FOUND' },
  // An administrator can cancel an approved return, so the item is open again.
  { from: [S.APPROVED_FOR_RETURN], to: S.OPEN, by: [ACTOR.ADMIN], only: 'FOUND' },
  // A lost item that is found and returned ends as returned.
  { from: [S.OPEN, S.POTENTIAL_MATCH], to: S.RETURNED, by: [ACTOR.SYSTEM], only: 'LOST' },
  // The owner or an administrator can close an open report.
  { from: [S.OPEN, S.POTENTIAL_MATCH], to: S.CLOSED, by: [ACTOR.OWNER, ACTOR.ADMIN] },
  // An administrator can close a found item that was mid-claim.
  { from: [S.UNDER_VERIFICATION, S.APPROVED_FOR_RETURN], to: S.CLOSED, by: [ACTOR.ADMIN], only: 'FOUND' },
  // An administrator can reopen a closed report.
  { from: [S.CLOSED], to: S.OPEN, by: [ACTOR.ADMIN] },
]);

/** True if `actor` may move a report of this type from one status to another. */
function canTransitionItem({ reportType, from, to, actor }) {
  // Allowed when at least one rule in the table fits.
  return ITEM_TRANSITIONS.some(
    // Check one rule against the requested change.
    (rule) =>
      // The report must be in a status this rule starts from,
      rule.from.includes(from) &&
      // and be moving to the status this rule leads to,
      rule.to === to &&
      // and the person making the change must be allowed by the rule,
      rule.by.includes(actor) &&
      // and the rule must apply to this type of report (or to both).
      (!rule.only || rule.only === reportType)
  );
}

/** Like canTransitionItem, but throws the standard 409 error when the change is not allowed. */
function assertItemTransition({ reportType, from, to, actor }) {
  // If the change is not in the table, refuse it.
  if (!canTransitionItem({ reportType, from, to, actor })) {
    // Reply 409 with a plain explanation.
    throw ApiError.invalidTransition(`A report that is ${from} cannot be changed to ${to} this way.`);
  }
}

// While a report is in one of these statuses its owner may still edit it.
const OWNER_EDITABLE_STATUSES = Object.freeze([S.OPEN, S.POTENTIAL_MATCH]);

// Make these rules available to other files.
module.exports = { ACTOR, ITEM_TRANSITIONS, canTransitionItem, assertItemTransition, OWNER_EDITABLE_STATUSES };
