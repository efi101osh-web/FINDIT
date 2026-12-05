// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Fixed lists of allowed values, defined once so every part of the backend agrees.
// (See documentation/DATABASE_SCHEMA.md section 3. More lists are added as their
// stages arrive.)

// The roles an account can have.
const ROLES = Object.freeze({
  // A regular user.
  USER: 'user',
  // An administrator.
  ADMIN: 'admin',
  // A recovery officer.
  RECOVERY_OFFICER: 'recovery_officer',
});
// The same roles as a plain list.
const ROLE_LIST = Object.freeze(Object.values(ROLES));

// Whether an account may be used.
const ACCOUNT_STATUSES = Object.freeze({
  // In good standing.
  ACTIVE: 'ACTIVE',
  // Blocked by an administrator.
  SUSPENDED: 'SUSPENDED',
});
// The account states as a plain list.
const ACCOUNT_STATUS_LIST = Object.freeze(Object.values(ACCOUNT_STATUSES));

// How staff should contact a user. This never exposes contact details to other users.
const CONTACT_PREFERENCES = Object.freeze(['IN_APP', 'EMAIL', 'PHONE']);

// ---- Lost and found reports (Stage 5) -----------------------------------------------------

// The two kinds of report.
const REPORT_TYPES = Object.freeze(['LOST', 'FOUND']);

// The kinds of item a report can describe.
const CATEGORIES = Object.freeze([
  // Electronic devices.
  'ELECTRONICS',
  // Bags.
  'BAGS',
  'WALLETS_AND_CARDS', // includes student ID cards
  // Keys.
  'KEYS',
  // Clothing.
  'CLOTHING',
  // Accessories.
  'ACCESSORIES',
  // Documents.
  'DOCUMENTS',
  // Books and stationery.
  'BOOKS_AND_STATIONERY',
  // Sports equipment.
  'SPORTS_EQUIPMENT',
  // Anything else.
  'OTHER',
]);

// The colours a report can use.
const COLOURS = Object.freeze([
  // Black, white, grey, silver, red, orange, yellow and green.
  'BLACK', 'WHITE', 'GREY', 'SILVER', 'RED', 'ORANGE', 'YELLOW', 'GREEN',
  // Blue, purple, pink, brown, beige, gold, multicolour and other.
  'BLUE', 'PURPLE', 'PINK', 'BROWN', 'BEIGE', 'GOLD', 'MULTICOLOUR', 'OTHER',
]);

// Roughly when during the day. Easy to pick on a phone, and easy to compare when matching.
const TIME_BANDS = Object.freeze([
  'MORNING', // 06:00 to 12:00
  'AFTERNOON', // 12:00 to 17:00
  'EVENING', // 17:00 to 21:00
  'NIGHT', // 21:00 to 06:00
  // The time is not known.
  'UNKNOWN',
]);

// Where a report is in its life.
const ITEM_STATUSES = Object.freeze({
  // Newly reported; nothing has happened yet.
  OPEN: 'OPEN',
  // A possible match was found.
  POTENTIAL_MATCH: 'POTENTIAL_MATCH',
  // A claim is being checked.
  UNDER_VERIFICATION: 'UNDER_VERIFICATION',
  // A claim was approved.
  APPROVED_FOR_RETURN: 'APPROVED_FOR_RETURN',
  // The item went back to its owner.
  RETURNED: 'RETURNED',
  // The report was closed.
  CLOSED: 'CLOSED',
});
// The statuses as a plain list.
const ITEM_STATUS_LIST = Object.freeze(Object.values(ITEM_STATUSES));
// What the public browse list may show. "Active" reports are shown by default; RETURNED may be
// asked for. CLOSED reports are never in the public list (only their owner and administrators see them).
const ACTIVE_ITEM_STATUSES = Object.freeze([
  // Newly reported.
  ITEM_STATUSES.OPEN,
  // A possible match was found.
  ITEM_STATUSES.POTENTIAL_MATCH,
  // A claim is being checked.
  ITEM_STATUSES.UNDER_VERIFICATION,
  // A claim was approved.
  ITEM_STATUSES.APPROVED_FOR_RETURN,
]);
// Browsable reports: the active ones plus returned. Closed is never browsable.
const BROWSABLE_ITEM_STATUSES = Object.freeze([...ACTIVE_ITEM_STATUSES, ITEM_STATUSES.RETURNED]);

// ---- Ownership claims (Stage 11) ----------------------------------------------------------
// Where a claim is in its life. In the prototype only PENDING, APPROVED, REJECTED and WITHDRAWN
// can happen; UNDER_REVIEW and NEEDS_MORE_INFORMATION are reserved for the full design (D-051).
const CLAIM_STATUSES = Object.freeze({
  // Just sent; an administrator has not decided yet.
  PENDING: 'PENDING',
  // An administrator has started looking at it (not used in the prototype).
  UNDER_REVIEW: 'UNDER_REVIEW',
  // The administrator asked the claimant for more information (not used in the prototype).
  NEEDS_MORE_INFORMATION: 'NEEDS_MORE_INFORMATION',
  // The administrator accepted that the item is theirs.
  APPROVED: 'APPROVED',
  // The administrator did not accept the claim.
  REJECTED: 'REJECTED',
  // The claimant took the claim back.
  WITHDRAWN: 'WITHDRAWN',
});
// The claim statuses as a plain list.
const CLAIM_STATUS_LIST = Object.freeze(Object.values(CLAIM_STATUSES));
// A claim that is still waiting for a decision. A person may have only one of these per item.
const ACTIVE_CLAIM_STATUSES = Object.freeze([
  // Waiting.
  CLAIM_STATUSES.PENDING,
  // Being looked at.
  CLAIM_STATUSES.UNDER_REVIEW,
  // Waiting for the claimant to answer.
  CLAIM_STATUSES.NEEDS_MORE_INFORMATION,
]);

// Make all the lists available to other files.
// The most photos one report can have.
const MAX_IMAGES_PER_ITEM = 3;

// Make these available to other files.
module.exports = {
  REPORT_TYPES,
  CATEGORIES,
  COLOURS,
  TIME_BANDS,
  ITEM_STATUSES,
  ITEM_STATUS_LIST,
  ACTIVE_ITEM_STATUSES,
  BROWSABLE_ITEM_STATUSES,
  ROLES,
  ROLE_LIST,
  ACCOUNT_STATUSES,
  ACCOUNT_STATUS_LIST,
  CONTACT_PREFERENCES,
  MAX_IMAGES_PER_ITEM,
  CLAIM_STATUSES,
  CLAIM_STATUS_LIST,
  ACTIVE_CLAIM_STATUSES,
};
