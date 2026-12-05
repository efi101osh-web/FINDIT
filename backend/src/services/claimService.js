// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Ownership claims on FOUND reports (Stage 11, the prototype version: documentation/DECISIONS.md D-051).
//
// The flow:
//   1. A normal user says "this found item is mine" and gives an explanation and private proof.
//      The claim starts PENDING and the found report moves to UNDER_VERIFICATION.
//   2. The claimant can withdraw it while it is still waiting.
//   3. An administrator compares the proof with the finder's private details and approves or rejects.
//      Approving moves the report to APPROVED_FOR_RETURN and rejects every other waiting claim on it.
//      Rejecting (or withdrawing) puts the report back to OPEN when nobody else is waiting.
//
// Privacy rules kept here (and tested):
//   * the private proof is only ever loaded for the claimant who wrote it, or for an administrator
//   * claims in a LIST never carry the explanation or the proof
//   * someone else's claim looks as if it does not exist (404), never "forbidden"
//   * administrators and recovery officers cannot make claims
//   * every change of a report's status goes through services/statusRules.js

// Load the Claim model.
const Claim = require('../models/Claim');
// Load the Item model.
const Item = require('../models/Item');
// Load the User model.
const User = require('../models/User');
// Load the error type used to refuse a request.
const ApiError = require('../utils/ApiError');
// Load the helpers that build safe replies.
const { toItemCard, toClaimSummary, toClaimDetail, toAdminClaimRow, toAdminClaimDetail, toClaimantContact } = require('../utils/serializers');
// Load the status names, the roles and the claim statuses.
const { ITEM_STATUSES, ROLES, CLAIM_STATUSES, ACTIVE_CLAIM_STATUSES } = require('../config/constants');
// Load the status-change rules.
const { ACTOR, assertItemTransition } = require('./statusRules');

// A found report can be claimed while it is in one of these statuses.
const CLAIMABLE_STATUSES = Object.freeze([ITEM_STATUSES.OPEN, ITEM_STATUSES.POTENTIAL_MATCH, ITEM_STATUSES.UNDER_VERIFICATION]);

// The standard "claim not found" error. Used for a claim that does not exist AND for someone else's claim.
const claimNotFound = () => ApiError.notFound('Claim not found.');

// Works out the paging details that come with every list.
const pagingDetails = (page, limit, total) => ({ page, limit, total, totalPages: Math.ceil(total / limit) });

// Builds the claim logic; `items` is the report service (used to show a found report in full to an administrator).
function createClaimService({ items }) {
  /** Looks up the public cards of the reports these claims are about, in one database call. */
  async function loadCards(claims, viewerId) {
    // The distinct report ids on this page of claims.
    const ids = [...new Set(claims.map((claim) => String(claim.foundItemId)))];
    // Fetch those reports (without any private fields).
    const found = await Item.find({ _id: { $in: ids } });
    // Index their cards by id so each claim can find its report quickly.
    return new Map(found.map((item) => [String(item._id), toItemCard(item, viewerId)]));
  }

  /** How many claims on this report are still waiting for a decision (not counting one claim). */
  async function countActiveClaims(itemId, exceptClaimId) {
    // Count the waiting claims, leaving out the one we are changing.
    return Claim.countDocuments({ foundItemId: itemId, _id: { $ne: exceptClaimId }, status: { $in: ACTIVE_CLAIM_STATUSES } });
  }

  /** When no claim is waiting any more, a report that was under verification goes back to open. */
  async function reopenIfNobodyWaiting(itemId, exceptClaimId) {
    // Somebody else is still waiting: leave the report as it is.
    if ((await countActiveClaims(itemId, exceptClaimId)) > 0) return;
    // Look at the report.
    const item = await Item.findById(itemId);
    // Only a report that is under verification goes back to open.
    if (!item || item.status !== ITEM_STATUSES.UNDER_VERIFICATION) return;
    // Check the status rules allow this (the backend moving it back to open).
    assertItemTransition({ reportType: item.reportType, from: item.status, to: ITEM_STATUSES.OPEN, actor: ACTOR.SYSTEM });
    // Change the status, but only if it is still under verification.
    await Item.updateOne({ _id: item._id, status: ITEM_STATUSES.UNDER_VERIFICATION }, { status: ITEM_STATUSES.OPEN });
  }

  // Hand back the claim actions.
  return {
    // ---- the claimant's side --------------------------------------------------------------------

    // Make a claim on a found report.
    async create(user, { foundItemId, explanation, privateEvidence }) {
      // Staff accounts may not claim, to avoid a conflict of interest.
      if (user.role !== ROLES.USER) throw ApiError.forbidden('Administrator and staff accounts cannot claim items.');
      // Load the report.
      const item = await Item.findById(foundItemId);
      // It must exist, be a found report, and not be closed (a closed report looks as if it does not exist).
      if (!item || item.reportType !== 'FOUND' || item.status === ITEM_STATUSES.CLOSED) throw ApiError.notFound('Found report not found.');
      // Nobody can claim the item they reported themselves.
      if (String(item.reporterId) === String(user._id)) throw ApiError.forbidden('You cannot claim an item you reported yourself.');
      // The report must still be in a status where a claim makes sense.
      if (!CLAIMABLE_STATUSES.includes(item.status)) throw ApiError.conflict('This item can no longer be claimed.');
      // One waiting claim per person per report.
      const already = await Claim.exists({ foundItemId: item._id, claimantId: user._id, status: { $in: ACTIVE_CLAIM_STATUSES } });
      // They already have one: refuse with 409.
      if (already) throw ApiError.conflict('You already have a claim on this item.');
      // Save the claim under the person who sent it, always starting as pending (never taken from the request).
      const claim = await Claim.create({ foundItemId: item._id, claimantId: user._id, explanation, privateEvidence });
      // The first claim moves the report to "under verification".
      if (item.status !== ITEM_STATUSES.UNDER_VERIFICATION) {
        // Check the status rules allow this (the backend reacting to a claim).
        assertItemTransition({ reportType: item.reportType, from: item.status, to: ITEM_STATUSES.UNDER_VERIFICATION, actor: ACTOR.SYSTEM });
        // Change the status, but only if it has not changed in the meantime.
        await Item.updateOne({ _id: item._id, status: item.status }, { status: ITEM_STATUSES.UNDER_VERIFICATION });
        // Show the new status in the reply.
        item.status = ITEM_STATUSES.UNDER_VERIFICATION;
      }
      // Reply with the claim in full, since its writer may see everything in it.
      return toClaimDetail(claim, toItemCard(item, user._id));
    },

    // List my own claims, newest first.
    async listMine(user, { status, page, limit }) {
      // Only my claims, and only one status when chosen.
      const filter = { claimantId: user._id };
      // Narrow to one status when chosen.
      if (status) filter.status = status;
      // Fetch one page and count all matches at the same time.
      const [claims, total] = await Promise.all([
        // One page, newest first (the proof is NOT loaded).
        Claim.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit),
        // The total number of matches.
        Claim.countDocuments(filter),
      ]);
      // Find the cards of the reports these claims are about.
      const cards = await loadCards(claims, user._id);
      // Hand back the summaries and the paging details.
      return { claims: claims.map((claim) => toClaimSummary(claim, cards.get(String(claim.foundItemId)))), meta: pagingDetails(page, limit, total) };
    },

    // Show one of my claims in full, including my own proof.
    async getMine(user, id) {
      // Load it only if it is mine, and only now load the private proof.
      const claim = await Claim.findOne({ _id: id, claimantId: user._id }).select('+privateEvidence');
      // Not found, or not mine: both look the same.
      if (!claim) throw claimNotFound();
      // Find the report's card.
      const item = await Item.findById(claim.foundItemId);
      // Reply with the full claim.
      return toClaimDetail(claim, item ? toItemCard(item, user._id) : null);
    },

    // Take back a claim that has not been decided.
    async withdraw(user, id) {
      // Load it only if it is mine.
      const claim = await Claim.findOne({ _id: id, claimantId: user._id });
      // Not found, or not mine: both look the same.
      if (!claim) throw claimNotFound();
      // Only a claim that is still waiting can be taken back.
      if (!ACTIVE_CLAIM_STATUSES.includes(claim.status)) throw ApiError.invalidTransition('Only a claim that is still waiting can be withdrawn.');
      // Mark it withdrawn.
      claim.status = CLAIM_STATUSES.WITHDRAWN;
      // Save to the database (this re-runs the model's checks).
      await claim.save();
      // If nobody else is waiting, the report is open again.
      await reopenIfNobodyWaiting(claim.foundItemId, claim._id);
      // Find the report's card, which now shows its new status.
      const item = await Item.findById(claim.foundItemId);
      // Reply with the short version of the claim.
      return toClaimSummary(claim, item ? toItemCard(item, user._id) : null);
    },

    // ---- the administrator's side (these sit behind `authorize('admin')`) -------------------------

    // The review queue: every claim, oldest first by default.
    async listForAdmin(admin, { status, sort, page, limit }) {
      // Only one status when chosen.
      const filter = status ? { status } : {};
      // Oldest first puts the longest-waiting claims at the top.
      const order = sort === 'newest' ? { createdAt: -1, _id: -1 } : { createdAt: 1, _id: 1 };
      // Fetch one page and count all matches at the same time.
      const [claims, total] = await Promise.all([
        // One page (the proof is NOT loaded in a list).
        Claim.find(filter).sort(order).skip((page - 1) * limit).limit(limit),
        // The total number of matches.
        Claim.countDocuments(filter),
      ]);
      // Find the cards of the reports.
      const cards = await loadCards(claims, admin._id);
      // Find the names of the claimants.
      const people = await User.find({ _id: { $in: [...new Set(claims.map((claim) => String(claim.claimantId)))] } }).select('fullName');
      // Index them by id.
      const byId = new Map(people.map((person) => [String(person._id), person]));
      // Hand back the rows and the paging details.
      return {
        // One row per claim.
        claims: claims.map((claim) => toAdminClaimRow(claim, cards.get(String(claim.foundItemId)), byId.get(String(claim.claimantId)))),
        // Page, size, total and number of pages.
        meta: pagingDetails(page, limit, total),
      };
    },

    // One claim in full, next to the found report's private details, so the administrator can compare them.
    async getForAdmin(admin, id) {
      // Load it, including the private proof (this administrator may read it).
      const claim = await Claim.findById(id).select('+privateEvidence');
      // No such claim: reply 404.
      if (!claim) throw claimNotFound();
      // Find the claimant's contact details.
      const claimant = await User.findById(claim.claimantId).select('fullName email phoneNumber contactPreference');
      // The found report in full, with its private details and the finder's contact (this is the administrator's view).
      const foundItem = await items.getById(admin, claim.foundItemId);
      // How many other claims are waiting on the same report.
      const otherActiveClaims = await countActiveClaims(claim.foundItemId, claim._id);
      // Reply with everything the administrator needs (the same shape as API_CONTRACT.md 11.5).
      return { claim: toAdminClaimDetail(claim), claimant: toClaimantContact(claimant), foundItem, otherActiveClaims };
    },

    // Approve or reject a claim.
    async review(admin, id, { decision, note }) {
      // Load the claim.
      const claim = await Claim.findById(id);
      // No such claim: reply 404.
      if (!claim) throw claimNotFound();
      // Only a claim that is still waiting can be decided.
      if (!ACTIVE_CLAIM_STATUSES.includes(claim.status)) throw ApiError.invalidTransition('This claim has already been decided.');

      // True when the administrator is approving (otherwise they are rejecting).
      const approving = decision === 'APPROVE';
      // Approving.
      if (approving) {
        // Look at the report.
        const item = await Item.findById(claim.foundItemId);
        // The report must still be under verification, or approving makes no sense.
        if (!item || item.status !== ITEM_STATUSES.UNDER_VERIFICATION) {
          // Refuse with 409 and say why.
          throw ApiError.conflict('This report is no longer under verification, so the claim cannot be approved.');
        }
        // Check the status rules allow this (the backend reacting to an approved claim).
        assertItemTransition({ reportType: item.reportType, from: item.status, to: ITEM_STATUSES.APPROVED_FOR_RETURN, actor: ACTOR.SYSTEM });
        // Change the status, but only if it is still under verification.
        const changed = await Item.updateOne({ _id: item._id, status: ITEM_STATUSES.UNDER_VERIFICATION }, { status: ITEM_STATUSES.APPROVED_FOR_RETURN });
        // Somebody changed it at the same moment: refuse.
        if (changed.modifiedCount !== 1) throw ApiError.conflict('This report just changed. Please open the claim again.');
        // Every other waiting claim on this report is rejected, with an explanation for them.
        await Claim.updateMany(
          // The other waiting claims on the same report.
          { foundItemId: claim.foundItemId, _id: { $ne: claim._id }, status: { $in: ACTIVE_CLAIM_STATUSES } },
          // They are rejected now, by this administrator.
          { status: CLAIM_STATUSES.REJECTED, reviewedBy: admin._id, reviewedAt: new Date(), reviewNote: 'Another claim for this item was approved.' }
        );
      }

      // Record the decision on this claim.
      claim.status = approving ? CLAIM_STATUSES.APPROVED : CLAIM_STATUSES.REJECTED;
      // Who decided.
      claim.reviewedBy = admin._id;
      // The note the claimant will read (it may be empty for an approval).
      claim.reviewNote = note || undefined;
      // When it was decided.
      claim.reviewedAt = new Date();
      // Save to the database (this re-runs the model's checks).
      await claim.save();

      // A rejected claim may leave the report with nobody waiting, so it opens again.
      if (!approving) await reopenIfNobodyWaiting(claim.foundItemId, claim._id);
      // Look at the report again, to say what its status is now.
      const itemNow = await Item.findById(claim.foundItemId);
      // Reply as API_CONTRACT.md 11.6 says: the claim in short form and the report's new status.
      return { claim: toClaimSummary(claim, itemNow ? toItemCard(itemNow, admin._id) : null), itemStatus: itemNow ? itemNow.status : null };
    },
  };
}

// Make this builder available to other files.
module.exports = createClaimService;
