// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// The `items` collection: one document per LOST or FOUND report. See
// documentation/DATABASE_SCHEMA.md section 5 for the full design.
//
// PRIVATE fields use `select: false`, which means "never load this unless I explicitly ask":
//   privateDetails, privateStorageLocation, closeReason
// `reporterId` is never sent to other users either (serializers decide; see utils/serializers.js).

// Load Mongoose, the library that talks to MongoDB.
const mongoose = require('mongoose');
// Load the allowed values for report fields.
const {
  REPORT_TYPES,
  CATEGORIES,
  COLOURS,
  TIME_BANDS,
  ITEM_STATUS_LIST,
  ITEM_STATUSES,
} = require('../config/constants');
// Load the valid campus zone codes and the longest place detail allowed.
const { ZONE_CODES, MAX_DETAIL_LENGTH } = require('../config/campusLocations');

// One photo: where it is on the web, and the id Cloudinary needs to find or delete it later.
const imageSchema = new mongoose.Schema(
  { url: { type: String, required: true }, publicId: { type: String, required: true } },
  { _id: false }
);

// The shape of one lost or found report.
const itemSchema = new mongoose.Schema(
  {
    // `immutable`: once saved, these can never be changed through the model.
    // Lost or found; cannot be changed once saved.
    reportType: { type: String, enum: REPORT_TYPES, required: true, immutable: true },
    // A short headline: 3 to 80 characters.
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 80 },
    // What kind of thing it is, from the allowed list.
    category: { type: String, enum: CATEGORIES, required: true },
    // The public description: 10 to 1000 characters.
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 1000 },
    // The main colour, from the allowed list.
    colour: { type: String, enum: COLOURS, required: true },
    // An optional brand name.
    brand: { type: String, trim: true, maxlength: 40 },
    // Details only the owner and administrators may see; never loaded unless asked for.
    privateDetails: { type: String, trim: true, maxlength: 1000, select: false },
    // The campus zone where it happened.
    generalLocation: { type: String, enum: ZONE_CODES, required: true },
    // The specific place inside that zone.
    locationDetail: { type: String, trim: true, maxlength: MAX_DETAIL_LENGTH },
    // The day it was lost or found.
    dateOccurred: { type: Date, required: true },
    // A rough time of day (unknown by default).
    approximateTime: { type: String, enum: TIME_BANDS, default: 'UNKNOWN', required: true },
    // Where the report is in its life; new reports start open.
    status: { type: String, enum: ITEM_STATUS_LIST, default: ITEM_STATUSES.OPEN, required: true },
    // Who wrote the report; cannot be changed once saved.
    reporterId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    // The report's photos (up to three). The server only saves addresses of its own Cloudinary photos.
    images: { type: [imageSchema], default: [] },
    handedToOffice: { type: Boolean, default: false }, // FOUND reports only
    privateStorageLocation: { type: String, trim: true, maxlength: 200, select: false }, // FOUND only
    // When the report was closed.
    closedAt: { type: Date },
    // Why it was closed; private and never loaded unless asked for.
    closeReason: { type: String, trim: true, maxlength: 200, select: false },
  },
  // Mongoose adds createdAt and updatedAt automatically.
  { timestamps: true }
);

// The two "found only" fields make no sense on a lost report, so the database layer refuses them too.
itemSchema.pre('validate', function checkFoundOnlyFields() {
  // Lost reports may not use the found-only fields.
  if (this.reportType === 'LOST') {
    // A lost report cannot be marked as handed to an office.
    if (this.handedToOffice === true) this.invalidate('handedToOffice', 'Only found reports can be handed to an office.');
    // A lost report cannot have a storage location.
    if (this.privateStorageLocation) this.invalidate('privateStorageLocation', 'Only found reports have a storage location.');
  }
});

// Indexes (what each is for is in DATABASE_SCHEMA.md): browsing, matching, "my reports", dates, places.
// Fast browsing: by type and status, newest first.
itemSchema.index({ reportType: 1, status: 1, createdAt: -1 });
// Fast matching: by category, type and status.
itemSchema.index({ category: 1, reportType: 1, status: 1 });
// Fast "My reports": by reporter, newest first.
itemSchema.index({ reporterId: 1, createdAt: -1 });
// Fast sorting by the date it happened.
itemSchema.index({ dateOccurred: -1 });
// Fast filtering by campus zone.
itemSchema.index({ generalLocation: 1 });

// Create the Item model (the items collection) and share it with other files.
module.exports = mongoose.model('Item', itemSchema);
