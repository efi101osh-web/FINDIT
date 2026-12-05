// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// The `claims` collection: one document per ownership claim on a FOUND report. See
// documentation/DATABASE_SCHEMA.md section 6 for the full design.
//
// The private proof (`privateEvidence`) uses `select: false`, which means "never load this unless
// I explicitly ask": lists and ordinary lookups never contain it. Only the claimant who wrote it and
// an administrator may ask for it (see services/claimService.js and utils/serializers.js).

// Load Mongoose, the library that talks to MongoDB.
const mongoose = require('mongoose');
// Load the allowed claim statuses.
const { CLAIM_STATUSES, CLAIM_STATUS_LIST } = require('../config/constants');

// The shape of one claim.
const claimSchema = new mongoose.Schema(
  {
    // The found report being claimed; cannot be changed once saved.
    foundItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', required: true, immutable: true },
    // The person who says it is theirs; cannot be changed once saved.
    claimantId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    // Why they believe it is theirs: 10 to 1000 characters.
    explanation: { type: String, required: true, trim: true, minlength: 10, maxlength: 1000 },
    // Details only the real owner would know; never loaded unless asked for.
    privateEvidence: { type: String, required: true, trim: true, minlength: 10, maxlength: 2000, select: false },
    // Where the claim is in its life; new claims start pending.
    status: { type: String, enum: CLAIM_STATUS_LIST, default: CLAIM_STATUSES.PENDING, required: true },
    // The administrator who decided it.
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    // A note written for the claimant to read (why it was rejected, or where to collect the item).
    reviewNote: { type: String, trim: true, maxlength: 1000 },
    // When it was decided.
    reviewedAt: { type: Date },
  },
  // Mongoose adds createdAt and updatedAt automatically.
  { timestamps: true }
);

// Fast "My claims": by claimant, newest first.
claimSchema.index({ claimantId: 1, createdAt: -1 });
// Fast "the claims on this report": needed to reject the others when one is approved.
claimSchema.index({ foundItemId: 1, status: 1 });
// Fast administrator queue: by status, oldest first.
claimSchema.index({ status: 1, createdAt: -1 });

// Create the Claim model (the claims collection) and share it with other files.
module.exports = mongoose.model('Claim', claimSchema);
