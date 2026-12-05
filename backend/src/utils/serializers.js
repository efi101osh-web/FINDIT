// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Serializers decide EXACTLY which fields leave the backend. They build the reply from an
// allow-list (they never "remove the bad fields"), so a field added to a model later is
// private by default until someone deliberately adds it here.

/** What the account owner (and administrators) may see about a user. Never the password hash. */
function toUserView(user) {
  // The allow-list of account fields that may be shown.
  return {
    // The account's id, as text.
    id: String(user._id),
    // Their name.
    fullName: user.fullName,
    // Their email.
    email: user.email,
    // Their role (user, admin or recovery officer).
    role: user.role,
    // Their phone number, or null if they gave none.
    phoneNumber: user.phoneNumber || null,
    // Their profile picture details, or null if none.
    profileImage: user.profileImage ? { url: user.profileImage.url, publicId: user.profileImage.publicId } : null,
    // How they like to be contacted.
    contactPreference: user.contactPreference,
    // Whether the account is active or suspended.
    accountStatus: user.accountStatus,
    // When the account was made, as standard date text.
    createdAt: user.createdAt ? new Date(user.createdAt).toISOString() : null,
  };
}

// ---- Reports (items) -------------------------------------------------------------------------
//
// Three levels of what a viewer may see:
//   card     (lists)           safe for every logged-in user
//   detail   (one report)      the card plus the public details
//   private  (detail, for the reporter and administrators only)
//                              privateDetails, privateStorageLocation, closedAt, closeReason
//   reporter (administrators only) the reporter's name and contact details
//
// The reporter's id is NEVER sent. Other people only learn `isMine: false`.

// Turns a date into standard text, or null when there is no date.
// Cloudinary can resize a photo when asked in its address: 480 pixels wide is plenty for a list card.
const cardPhotoUrl = (url) => url.replace('/image/upload/', '/image/upload/w_480,c_limit,q_auto,f_auto/');

// Turn a date into ISO text, or null when there is no date.
const iso = (date) => (date ? new Date(date).toISOString() : null);

// Builds the small public version of a report, used in lists.
function toItemCard(item, viewerId) {
  // The allow-list of fields every logged-in user may see.
  return {
    // The report's id, as text.
    id: String(item._id),
    // Whether it is lost or found.
    reportType: item.reportType,
    // The headline.
    title: item.title,
    // The kind of item.
    category: item.category,
    // The main colour.
    colour: item.colour,
    // The campus zone.
    generalLocation: item.generalLocation,
    // The place inside the zone, or null.
    locationDetail: item.locationDetail || null,
    // The day it happened.
    dateOccurred: iso(item.dateOccurred),
    // Where the report is in its life.
    status: item.status,
    image: item.images && item.images.length > 0 ? { url: cardPhotoUrl(item.images[0].url) } : null, // a small copy of the first photo
    // True only when the viewer wrote this report (the writer's id is never sent).
    isMine: String(item.reporterId) === String(viewerId),
    // When the report was created.
    createdAt: iso(item.createdAt),
  };
}

/**
 * @param options.includePrivate  true only for the reporter and administrators
 * @param options.reporter        the reporter's contact details; only passed for administrators
 */
function toItemDetail(item, viewerId, { includePrivate = false, reporter = null } = {}) {
  // Start with the card, then add the public details.
  const detail = {
    // Everything that is on the card.
    ...toItemCard(item, viewerId),
    // The public description.
    description: item.description,
    // The brand, or null.
    brand: item.brand || null,
    // The rough time of day.
    approximateTime: item.approximateTime,
    images: (item.images || []).map((image) => ({ url: image.url, publicId: image.publicId })), // every photo, full size
    // When the report was last edited.
    updatedAt: iso(item.updatedAt),
  };
  // Found reports also say whether the item was handed to an office.
  if (item.reportType === 'FOUND') detail.handedToOffice = Boolean(item.handedToOffice);

  // Private fields: only for the writer and administrators.
  if (includePrivate) {
    // The private details the writer added.
    detail.privateDetails = item.privateDetails || null;
    // Found reports only: where the item is being kept.
    if (item.reportType === 'FOUND') detail.privateStorageLocation = item.privateStorageLocation || null;
    // When the report was closed, if it was.
    detail.closedAt = iso(item.closedAt);
    // Why it was closed, if it was.
    detail.closeReason = item.closeReason || null;
  }
  // Administrators only: add who wrote the report.
  if (reporter) {
    // The writer's identity and contact details.
    detail.reporter = {
      // Their account id.
      id: String(reporter._id),
      // Their name.
      fullName: reporter.fullName,
      // Their email.
      email: reporter.email,
      // Their phone number, or null.
      phoneNumber: reporter.phoneNumber || null,
      // How they like to be contacted.
      contactPreference: reporter.contactPreference,
    };
  }
  // Hand back the finished detail.
  return detail;
}

// One row of the administrator's report list: the public card plus who wrote it (name only, no
// contact details; those are in the full view that an administrator opens on one report).
function toAdminItemRow(item, viewerId, reporter) {
  // Hand back the card with the extra management details.
  return {
    // Everything that is on the card.
    ...toItemCard(item, viewerId),
    // The writer's id and name, or null if that account no longer exists.
    reporter: reporter ? { id: String(reporter._id), fullName: reporter.fullName } : null,
    // Found reports say whether the item was handed to an office; lost reports have no such thing.
    handedToOffice: item.reportType === 'FOUND' ? Boolean(item.handedToOffice) : null,
    // When the report was last changed.
    updatedAt: iso(item.updatedAt),
  };
}

// ---- Claims -------------------------------------------------------------------------------------
//
// Two levels of what a viewer may see:
//   summary  (lists)            the claim's status and note, plus the public card of the found report.
//                               NEVER the explanation or the private proof.
//   detail   (one claim)        the summary plus the explanation and the private proof. Only the
//                               claimant who wrote it, and administrators, are ever given this.
// The claimant's id is never sent to the claimant's own apps or lists; administrators get the name.

// The small version of a claim, used in lists.
function toClaimSummary(claim, itemCard) {
  // The allow-list of fields that are safe in a list.
  return {
    // The claim's id, as text.
    id: String(claim._id),
    // Where the claim is in its life.
    status: claim.status,
    // The public card of the found report (or null if it no longer exists).
    foundItem: itemCard || null,
    // The note the administrator wrote for the claimant, or null.
    reviewNote: claim.reviewNote || null,
    // When it was decided, or null.
    reviewedAt: iso(claim.reviewedAt),
    // When it was sent.
    createdAt: iso(claim.createdAt),
    // When it last changed.
    updatedAt: iso(claim.updatedAt),
  };
}

// One claim in full, for the claimant who wrote it.
function toClaimDetail(claim, itemCard) {
  // Start with the summary, then add what only the claimant and administrators may read.
  return {
    // Everything that is in the summary.
    ...toClaimSummary(claim, itemCard),
    // Why they believe it is theirs.
    explanation: claim.explanation,
    // The private proof (only present when it was loaded on purpose).
    privateEvidence: claim.privateEvidence || null,
  };
}

// One row of the administrator's claim list: the summary plus who made the claim (name only).
function toAdminClaimRow(claim, itemCard, claimant) {
  // Hand back the summary with the extra management detail.
  return {
    // Everything that is in the summary.
    ...toClaimSummary(claim, itemCard),
    // The claimant's id and name, or null if that account no longer exists.
    claimant: claimant ? { id: String(claimant._id), fullName: claimant.fullName } : null,
  };
}

// One claim in full, for an administrator (the claimant's contact details come separately).
function toAdminClaimDetail(claim) {
  // The fields an administrator reviews.
  return {
    // The claim's id, as text.
    id: String(claim._id),
    // Where the claim is in its life.
    status: claim.status,
    // Why they believe it is theirs.
    explanation: claim.explanation,
    // The private proof, loaded on purpose for this administrator.
    privateEvidence: claim.privateEvidence || null,
    // The note written for the claimant, or null.
    reviewNote: claim.reviewNote || null,
    // When it was decided, or null.
    reviewedAt: iso(claim.reviewedAt),
    // When it was sent.
    createdAt: iso(claim.createdAt),
    // When it last changed.
    updatedAt: iso(claim.updatedAt),
  };
}

// The claimant's contact details, for administrators only (null if the account is gone).
function toClaimantContact(claimant) {
  // No account any more.
  if (!claimant) return null;
  // The allow-list of contact fields.
  return {
    // Their account id.
    id: String(claimant._id),
    // Their name.
    fullName: claimant.fullName,
    // Their email.
    email: claimant.email,
    // Their phone number, or null.
    phoneNumber: claimant.phoneNumber || null,
    // How they like to be contacted.
    contactPreference: claimant.contactPreference,
  };
}

// Make the shapes available to other files.
module.exports = { toUserView, toItemCard, toItemDetail, toAdminItemRow, toClaimSummary, toClaimDetail, toAdminClaimRow, toAdminClaimDetail, toClaimantContact };
