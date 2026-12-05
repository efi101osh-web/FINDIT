// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// The rules for lost and found reports: creating, viewing, listing your own, editing, closing.
//
// Who may do what (see documentation/REQUIREMENTS.md section 4):
//   * any logged-in user may create a report, list their own, and browse and search everyone's
//     PUBLIC cards (never closed reports, never private fields)
//   * anyone logged in may view a report, but only its OWNER or an ADMINISTRATOR sees the
//     private fields, and only an administrator sees the reporter's contact details
//   * a CLOSED report is invisible to everyone except its owner and administrators
//   * only the OWNER may edit or close a report in Stage 5. Administrator editing and closing
//     arrive with the audit log (Stage 12), because administrators' actions must be recorded.

// Load the Item model.
const Item = require('../models/Item');
// Load the User model.
const User = require('../models/User');
// Load the error type used to refuse a request.
const ApiError = require('../utils/ApiError');
// Load the helpers that build safe replies.
const { toItemCard, toItemDetail } = require('../utils/serializers');
// Load the checker that a zone and a place fit together.
const { checkLocation } = require('../config/campusLocations');
// Load the status and role names.
const { ITEM_STATUSES, ROLES } = require('../config/constants');
// Load the status-change rules.
const { ACTOR, assertItemTransition, OWNER_EDITABLE_STATUSES } = require('./statusRules');
// Load the helpers that build the browse query and sort order.
const { buildBrowseFilter, sortFor } = require('./itemSearch');

// The private fields to ask the database for, only when the viewer may see them.
const PRIVATE_FIELDS = '+privateDetails +privateStorageLocation +closeReason';
// The fields an owner may change on a report.
const EDITABLE_FIELDS = [
  'title', 'category', 'description', 'colour', 'brand', 'dateOccurred', 'approximateTime',
  'privateDetails', 'handedToOffice', 'privateStorageLocation',
];
// The fields that only found reports may have.
const FOUND_ONLY_FIELDS = ['handedToOffice', 'privateStorageLocation'];

// True when this user wrote this report.
const isOwner = (user, item) => String(item.reporterId) === String(user._id);
// True when this user is an administrator.
const isAdmin = (user) => user.role === ROLES.ADMIN;
// The standard "report not found" error.
const notFound = () => ApiError.notFound('Report not found.');

// Builds the report logic.
function createItemService({ images }) {
  /** Loads a report, or throws 404. */
  async function loadOrFail(id, select) {
    // Prepare to look the report up by its id.
    const query = Item.findById(id);
    // Run the lookup, adding the private fields if they were asked for.
    const item = await (select ? query.select(select) : query);
    // No such report: reply 404.
    if (!item) throw notFound();
    // Hand the report back.
    return item;
  }

  /** For edit/close: the owner may proceed; everyone else is refused (404 if they could not even see it). */
  function requireOwner(user, item) {
    // The writer may carry on.
    if (isOwner(user, item)) return;
    // A closed report looks as if it does not exist; otherwise say "not allowed".
    throw item.status === ITEM_STATUSES.CLOSED ? notFound() : ApiError.forbidden('Only the person who wrote this report can do that.');
  }

  // Hand back the report actions.
  return {
    // Create a report for this user.
    async create(user, data) {
      // Save it with this user as the writer and the status open, never taken from the request.
      // Only photos uploaded through this server (to our Cloudinary account) may be attached.
      images.checkOwnImages(data.images);
      // Save the report under the person who sent it.
      const item = await Item.create({ ...data, reporterId: user._id, status: ITEM_STATUSES.OPEN });
      // Reply with the report, private fields included, since its writer may see them.
      return toItemDetail(item, user._id, { includePrivate: true });
    },

    // Show one report, as much as this viewer may see.
    async getById(user, id) {
      // Load the report without its private fields.
      const item = await loadOrFail(id);
      // Is the viewer the writer?
      const owner = isOwner(user, item);
      // Is the viewer an administrator?
      const admin = isAdmin(user);

      // A closed report is hidden from everyone but its owner and administrators.
      if (item.status === ITEM_STATUSES.CLOSED && !owner && !admin) throw notFound();

      // Anyone else sees only the public view.
      if (!owner && !admin) {
        // Return the public view.
        return toItemDetail(item, user._id); // the public view: no private fields at all
      }
      // Only now are the private fields loaded from the database.
      const full = await loadOrFail(id, PRIVATE_FIELDS);
      // Administrators also get the writer's contact details.
      const reporter = admin ? await User.findById(item.reporterId).select('fullName email phoneNumber contactPreference') : null;
      // Reply with the full view.
      return toItemDetail(full, user._id, { includePrivate: true, reporter });
    },

    /** Browse and search everyone's reports: public cards only. CLOSED reports are never included. */
    async browse(user, query) {
      // Turn the search request into a database filter.
      const filter = buildBrowseFilter(query);
      // Pick the paging and sort choices out of the request.
      const { page, limit, sort } = query;
      // Fetch one page and count all matches at the same time.
      const [items, total] = await Promise.all([
        // One page: filter, sort, skip earlier pages and limit the size.
        Item.find(filter).sort(sortFor(sort)).skip((page - 1) * limit).limit(limit),
        // The total number of matches.
        Item.countDocuments(filter),
      ]);
      // Hand back the page and its paging details.
      return {
        // Public cards only.
        items: items.map((item) => toItemCard(item, user._id)),
        // Paging details: page, size, total and number of pages.
        meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
      };
    },

    // List the user's own reports, newest first.
    async listMine(user, { reportType, status, page, limit }) {
      // Only reports written by this user.
      const filter = { reporterId: user._id };
      // Narrow to lost or found, when chosen.
      if (reportType) filter.reportType = reportType;
      // Narrow to one status, when chosen.
      if (status) filter.status = status;

      // Fetch one page and count all matches at the same time.
      const [items, total] = await Promise.all([
        // One page, newest first.
        Item.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit),
        // The total number of matches.
        Item.countDocuments(filter),
      ]);
      // Hand back the page and its paging details.
      return {
        // Public cards.
        items: items.map((item) => toItemCard(item, user._id)),
        // Paging details.
        meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
      };
    },

    // Edit one of my own reports.
    async update(user, id, changes) {
      // Load it with the private fields, since the writer may change them.
      const item = await loadOrFail(id, PRIVATE_FIELDS);
      // Only the writer may go on.
      requireOwner(user, item);
      // Only open reports and potential matches can be edited.
      if (!OWNER_EDITABLE_STATUSES.includes(item.status)) {
        // Reply 409 (Conflict).
        throw ApiError.conflict('This report can no longer be edited.');
      }

      // Lost reports may not use found-only fields.
      if (item.reportType === 'LOST') {
        // Which found-only fields were sent?
        const wrong = FOUND_ONLY_FIELDS.filter((field) => changes[field] !== undefined);
        // At least one was sent.
        if (wrong.length > 0) {
          // Refuse with 400, naming each one.
          throw ApiError.validation(wrong.map((field) => ({ field, message: 'Only found reports can have this.' })));
        }
      }

      // The place is checked as a WHOLE (zone + detail), using what the report will say afterwards.
      const locationTouched = changes.generalLocation !== undefined || changes.locationDetail !== undefined;
      // The place is being changed.
      if (locationTouched) {
        // The zone after the change (the old one if it was not changed).
        const zone = changes.generalLocation ?? item.generalLocation;
        // The place detail after the change.
        let detail;
        // Choose the detail: the new one, or none when the zone changed.
        if (changes.locationDetail !== undefined) detail = changes.locationDetail; // may be null (clear)
        else if (zone !== item.generalLocation) detail = undefined; // the zone changed, so the old detail no longer applies
        // Nothing was sent for the detail and the zone is the same, so keep the old detail.
        else detail = item.locationDetail;

        // Check that the zone and the detail fit together.
        const problems = checkLocation(zone, detail);
        // Refuse with 400 if they do not fit.
        if (problems.length > 0) throw ApiError.validation(problems);
        // Save the new zone.
        item.generalLocation = zone;
        // Save the detail; an empty value removes it.
        item.locationDetail = detail === null || detail === '' ? undefined : detail;
      }

      // Go through the other fields an owner may change.
      // A new photo list replaces the old one (an empty list removes every photo).
      if (changes.images !== undefined) {
        // Same check as when creating.
        images.checkOwnImages(changes.images);
        // Swap in the new list.
        item.images = changes.images;
      }
      // Go through the fields that can be edited.
      for (const field of EDITABLE_FIELDS) {
        // Skip fields that were not sent.
        if (changes[field] === undefined) continue;
        // Save the new value (null clears the field).
        item[field] = changes[field] === null ? undefined : changes[field]; // null clears the field
      }
      // Save to the database (this re-runs the model's checks).
      await item.save();
      // Reply with the updated report.
      return toItemDetail(item, user._id, { includePrivate: true });
    },

    // Close one of my own reports.
    async close(user, id, { reason } = {}) {
      // Load it with the private fields.
      const item = await loadOrFail(id, PRIVATE_FIELDS);
      // Only the writer may go on.
      requireOwner(user, item);
      // Check that the status rules let the owner close it right now.
      assertItemTransition({ reportType: item.reportType, from: item.status, to: ITEM_STATUSES.CLOSED, actor: ACTOR.OWNER });

      // Mark it closed.
      item.status = ITEM_STATUSES.CLOSED;
      // Record when it was closed.
      item.closedAt = new Date();
      // Record the reason, if one was given.
      if (reason) item.closeReason = reason;
      // Save to the database.
      await item.save();
      // Reply with the closed report.
      return toItemDetail(item, user._id, { includePrivate: true });
    },
  };
}

// Make this builder available to other files.
module.exports = createItemService;
