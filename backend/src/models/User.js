// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// The `users` collection: one document per account. See documentation/DATABASE_SCHEMA.md
// section 4 for the full design.
//
// Notes for beginners:
//   * `select: false` means "never load this field unless I explicitly ask". The password
//     hash has it, so no query returns the hash by accident.
//   * `unique: true` on email makes the DATABASE refuse a second account with the same
//     email, even if two sign-ups arrive at exactly the same moment.

// Load Mongoose, the library that talks to MongoDB.
const mongoose = require('mongoose');
// Load the allowed roles, account states and contact choices.
const { ROLES, ROLE_LIST, ACCOUNT_STATUSES, ACCOUNT_STATUS_LIST, CONTACT_PREFERENCES } = require('../config/constants');

// The shape of a profile picture: where it is and its id in the image service.
const profileImageSchema = new mongoose.Schema(
  {
    // The web address of the picture.
    url: { type: String, required: true },
    // The picture's id in the image service.
    publicId: { type: String, required: true },
  },
  // Do not give the picture its own database id.
  { _id: false }
);

// The shape of one account.
const userSchema = new mongoose.Schema(
  {
    // Their name: 2 to 80 characters, with surrounding spaces removed.
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    // Their email: unique, always lower case, up to 254 characters.
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    // The scrambled password; never loaded unless asked for.
    passwordHash: { type: String, required: true, select: false },
    // The role: user, admin or recovery officer; every new account starts as a plain user.
    role: { type: String, enum: ROLE_LIST, default: ROLES.USER, required: true },
    // An optional phone number, 7 to 20 characters.
    phoneNumber: { type: String, trim: true, minlength: 7, maxlength: 20 },
    profileImage: { type: profileImageSchema, default: undefined }, // set from Stage 9
    // How they like to be contacted (in the app by default).
    contactPreference: { type: String, enum: CONTACT_PREFERENCES, default: 'IN_APP', required: true },
    // Active or suspended; new accounts start active.
    accountStatus: { type: String, enum: ACCOUNT_STATUS_LIST, default: ACCOUNT_STATUSES.ACTIVE, required: true },
  },
  // Mongoose adds createdAt and updatedAt automatically.
  { timestamps: true }
);

// Speeds up the administrators' user list (Stage 12).
userSchema.index({ role: 1, accountStatus: 1 });

// Create the User model (the users collection) and share it with other files.
module.exports = mongoose.model('User', userSchema);
