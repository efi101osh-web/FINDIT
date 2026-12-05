// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// What an administrator can do: see the numbers, manage every report, and manage accounts.
//
// This is the small version agreed for the prototype (documentation/DECISIONS.md D-047, claims added by D-051):
//   * the overview counts users and reports (claims and recovery do not exist yet)
//   * an administrator can close a report or open a closed one again
//   * an administrator can suspend or reactivate another account, or change its role
//   * there is no audit log
//
// Every route that uses this service sits behind `authenticate` and `authorize('admin')`.
// Because `authenticate` only lets ACTIVE accounts through, the person making a change is always
// an active administrator. Since they may not change their own account, at least one active
// administrator always remains, so "the last administrator can never be removed" holds without
// needing a separate check.

// Load the Item model.
const Item = require('../models/Item');
// Load the User model.
const User = require('../models/User');
// Load the Claim model.
const Claim = require('../models/Claim');
// Load the error type used to refuse a request.
const ApiError = require('../utils/ApiError');
// Load the helpers that build safe replies.
const { toUserView, toAdminItemRow } = require('../utils/serializers');
// Load the status names, the lists of them, and the account states.
const { ITEM_STATUSES, ITEM_STATUS_LIST, ACTIVE_ITEM_STATUSES, ACCOUNT_STATUSES, ACTIVE_CLAIM_STATUSES } = require('../config/constants');
// Load the status-change rules.
const { ACTOR, assertItemTransition } = require('./statusRules');
// Load the helpers that build the report filter and sort order, and make typed text safe.
const { buildAdminFilter, sortFor, escapeRegex } = require('./itemSearch');

// How many of the newest reports the overview shows.
const RECENT_COUNT = 5;

// Works out the paging details that come with every list.
const pagingDetails = (page, limit, total) => ({ page, limit, total, totalPages: Math.ceil(total / limit) });

// Builds the administrator logic; `items` is the report service (used to show one report in full).
function createAdminService({ items }) {
  /** Looks up the names of the people who wrote these reports, in one database call. */
  async function loadReporters(reports) {
    // The distinct writer ids on this page of reports.
    const ids = [...new Set(reports.map((report) => String(report.reporterId)))];
    // Fetch just their ids and names.
    const people = await User.find({ _id: { $in: ids } }).select('fullName');
    // Index them by id so each report can find its writer quickly.
    return new Map(people.map((person) => [String(person._id), person]));
  }

  // Hand back the administrator actions.
  return {
    // The headline numbers, all counted from the database.
    async overview(admin) {
      // Run every count at the same time.
      const [totalUsers, activeUsers, lostTotal, lostActive, foundTotal, foundActive, perStatus, recent, claimsTotal, claimsWaiting] = await Promise.all([
        // Every account.
        User.countDocuments(),
        // Accounts that are not suspended.
        User.countDocuments({ accountStatus: ACCOUNT_STATUSES.ACTIVE }),
        // Every lost report.
        Item.countDocuments({ reportType: 'LOST' }),
        // Lost reports that are still active.
        Item.countDocuments({ reportType: 'LOST', status: { $in: ACTIVE_ITEM_STATUSES } }),
        // Every found report.
        Item.countDocuments({ reportType: 'FOUND' }),
        // Found reports that are still active.
        Item.countDocuments({ reportType: 'FOUND', status: { $in: ACTIVE_ITEM_STATUSES } }),
        // How many reports there are in each status.
        Item.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
        // The newest few reports.
        Item.find().sort(sortFor('newest')).limit(RECENT_COUNT),
        // Every claim.
        Claim.countDocuments(),
        // Claims still waiting for an administrator.
        Claim.countDocuments({ status: { $in: ACTIVE_CLAIM_STATUSES } }),
      ]);

      // Start every status at zero, so a status with no reports still appears in the chart.
      const byStatus = Object.fromEntries(ITEM_STATUS_LIST.map((status) => [status, 0]));
      // Fill in the real counts.
      for (const row of perStatus) byStatus[row._id] = row.count;
      // Find the names of the people who wrote the newest reports.
      const reporters = await loadReporters(recent);

      // Hand back the numbers and the newest reports.
      return {
        // Account counts.
        users: { total: totalUsers, active: activeUsers, suspended: totalUsers - activeUsers },
        // Report counts.
        items: { lost: { total: lostTotal, active: lostActive }, found: { total: foundTotal, active: foundActive }, byStatus },
        // Claim counts: how many are waiting for a decision, and how many exist in total.
        claims: { waiting: claimsWaiting, total: claimsTotal },
        // The newest reports, as management rows.
        recentItems: recent.map((item) => toAdminItemRow(item, admin._id, reporters.get(String(item.reporterId)))),
      };
    },

    // List every report, closed ones included.
    async listItems(admin, query) {
      // Turn the request into a database filter.
      const filter = buildAdminFilter(query);
      // Pick the paging choices out of the request.
      const { page, limit } = query;
      // Fetch one page and count all matches at the same time.
      const [found, total] = await Promise.all([
        // One page, newest first.
        Item.find(filter).sort(sortFor('newest')).skip((page - 1) * limit).limit(limit),
        // The total number of matches.
        Item.countDocuments(filter),
      ]);
      // Find the names of the people who wrote this page of reports.
      const reporters = await loadReporters(found);
      // Hand back the rows and the paging details.
      return {
        // One management row per report.
        items: found.map((item) => toAdminItemRow(item, admin._id, reporters.get(String(item.reporterId)))),
        // Page, size, total and number of pages.
        meta: pagingDetails(page, limit, total),
      };
    },

    // Close a report, or open a closed one again.
    async setItemStatus(admin, id, { status, note }) {
      // Load the report, including the private fields that a close or reopen touches.
      const item = await Item.findById(id).select('+closeReason');
      // No such report: reply 404.
      if (!item) throw ApiError.notFound('Report not found.');
      // Check that the status rules let an administrator make this change right now.
      assertItemTransition({ reportType: item.reportType, from: item.status, to: status, actor: ACTOR.ADMIN });
      // Cancelling an approved return must be explained.
      if (item.status === ITEM_STATUSES.APPROVED_FOR_RETURN && !note) {
        // Refuse with 400, pointing at the note.
        throw ApiError.validation([{ field: 'note', message: 'A note is required when taking an approved return back to open.' }]);
      }

      // Closing the report.
      if (status === ITEM_STATUSES.CLOSED) {
        // Mark it closed.
        item.status = ITEM_STATUSES.CLOSED;
        // Record when it was closed.
        item.closedAt = new Date();
        // Record the reason.
        item.closeReason = note;
      } else {
        // Opening it again: the report is open, and the old close details no longer apply.
        item.status = ITEM_STATUSES.OPEN;
        // Forget when it was closed.
        item.closedAt = undefined;
        // Forget why it was closed.
        item.closeReason = undefined;
      }
      // Save to the database (this re-runs the model's checks).
      await item.save();
      // Reply with the full administrator view of the report.
      return items.getById(admin, id);
    },

    // List and search accounts.
    async listUsers({ q, role, accountStatus, page, limit }) {
      // Start with no conditions, so every account matches.
      const filter = {};
      // Only this role, when chosen.
      if (role) filter.role = role;
      // Only active or only suspended, when chosen.
      if (accountStatus) filter.accountStatus = accountStatus;
      // Search text matches part of the name or the email, with special characters made harmless.
      if (q) {
        // A case-insensitive match for the typed text.
        const matches = { $regex: escapeRegex(q), $options: 'i' };
        // It may be in the name or in the email.
        filter.$or = [{ fullName: matches }, { email: matches }];
      }
      // Fetch one page and count all matches at the same time.
      const [users, total] = await Promise.all([
        // One page, newest accounts first.
        User.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit),
        // The total number of matches.
        User.countDocuments(filter),
      ]);
      // Hand back the accounts and the paging details.
      return { users: users.map(toUserView), meta: pagingDetails(page, limit, total) };
    },

    // Suspend or reactivate another account, or change its role.
    async updateUser(admin, id, changes) {
      // An administrator may not change their own account (this also protects the last administrator).
      if (String(admin._id) === String(id)) throw ApiError.forbidden('You cannot change your own role or account status.');
      // Load the account.
      const user = await User.findById(id);
      // No such account: reply 404.
      if (!user) throw ApiError.notFound('User not found.');
      // Apply the new account status, when one was sent.
      if (changes.accountStatus) user.accountStatus = changes.accountStatus;
      // Apply the new role, when one was sent.
      if (changes.role) user.role = changes.role;
      // Save to the database (this re-runs the model's checks).
      await user.save();
      // Reply with the updated account.
      return toUserView(user);
    },
  };
}

// Make this builder available to other files.
module.exports = createAdminService;
