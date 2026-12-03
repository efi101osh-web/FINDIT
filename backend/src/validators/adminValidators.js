// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// The exact shape each administrator endpoint accepts. Like the other validators these are
// "strict": any option that is not listed is refused.

// Load Zod, the library that checks the shape of data.
const { z } = require('zod');
// Load the allowed values for statuses, roles and account states.
const { ITEM_STATUSES, ITEM_STATUS_LIST, ROLE_LIST, ACCOUNT_STATUS_LIST } = require('../config/constants');
// Load the small rule builders that the report validators already use.
const { oneOf, text, reportType, page, limit } = require('./itemValidators');

// The options for the administrator's list of every report.
const adminListItemsQuery = z.strictObject({
  // Optional: search words, 2 to 60 characters.
  q: text('Search text', 2, 60).optional(),
  // Optional: only lost or only found.
  reportType: reportType.optional(),
  // Optional: any status at all, closed ones included (the public list never allows CLOSED).
  status: oneOf(ITEM_STATUS_LIST, 'Status').optional(),
  // Which page of results.
  page,
  // How many results per page.
  limit,
});

// What an administrator may do to a report's status: close it, or open it again.
const adminItemStatusSchema = z
  // Only these two fields are accepted.
  .strictObject({
    // The new status: only CLOSED or OPEN can be chosen by hand.
    status: oneOf([ITEM_STATUSES.CLOSED, ITEM_STATUSES.OPEN], 'Status'),
    // A short reason, kept on the report.
    note: text('Note', 1, 200).optional(),
  })
  // Closing a report needs a reason, so the owner can be told why.
  .refine((value) => value.status !== ITEM_STATUSES.CLOSED || value.note, {
    // Point the problem at the note field.
    path: ['note'],
    // The message shown when the reason is missing.
    error: 'A note is required when closing a report.',
    // Only run this check when nothing else is wrong.
    when: (payload) => payload.issues.length === 0,
  });

// The options for the administrator's list of accounts.
const adminListUsersQuery = z.strictObject({
  // Optional: part of a name or an email address.
  q: text('Search text', 2, 60).optional(),
  // Optional: only this role.
  role: oneOf(ROLE_LIST, 'Role').optional(),
  // Optional: only active or only suspended accounts.
  accountStatus: oneOf(ACCOUNT_STATUS_LIST, 'Account status').optional(),
  // Which page of results.
  page,
  // How many results per page.
  limit,
});

// What an administrator may change about another account.
const adminUpdateUserSchema = z
  // Only these two fields are accepted.
  .strictObject({
    // Suspend or reactivate the account.
    accountStatus: oneOf(ACCOUNT_STATUS_LIST, 'Account status').optional(),
    // Change the role.
    role: oneOf(ROLE_LIST, 'Role').optional(),
  })
  // Something must be sent, or there is nothing to do.
  .refine((value) => Object.keys(value).length > 0, {
    // The message shown when nothing was sent.
    error: 'Send at least one field to change.',
    // Only run this check when nothing else is wrong.
    when: (payload) => payload.issues.length === 0,
  });

// Make these available to other files.
module.exports = { adminListItemsQuery, adminItemStatusSchema, adminListUsersQuery, adminUpdateUserSchema };
