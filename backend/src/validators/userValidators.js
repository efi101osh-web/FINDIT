// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Load Zod, the library that checks the shape of data.
const { z } = require('zod');
// Load the reusable single-field rules.
const f = require('./fields');

// PATCH /users/me: send only what changes. Email, role and account status are NOT here,
// so sending them is refused. (A profile photo is added in Stage 9 with image upload.)
const updateProfileSchema = z
  // Only these fields are accepted; anything else is refused.
  .strictObject({
    // Optional: a new name.
    fullName: f.fullName.optional(),
    phoneNumber: f.phoneNumber.nullable().optional(), // null clears it
    // Optional: a new contact choice.
    contactPreference: f.contactPreference.optional(),
  })
  // `when`: only run this check if nothing else is already wrong, so a forbidden field is
  // reported as that, not also as "send at least one field".
  .refine((value) => Object.keys(value).length > 0, {
    // The message shown when nothing was sent.
    error: 'Send at least one field to change.',
    when: (payload) => payload.issues.length === 0,
  });

// What a password change must contain.
const changePasswordSchema = z
  // Only these fields are accepted; anything else is refused.
  .strictObject({
    // The password they use now.
    currentPassword: f.existingPassword,
    // The new password, which must be strong.
    newPassword: f.newPassword,
  })
  // The new password must differ from the current one.
  .refine((value) => value.currentPassword !== value.newPassword, {
    // Point the problem at the new-password field.
    path: ['newPassword'],
    // The message shown when they are the same.
    error: 'The new password must be different from the current one.',
    // Only run this check when nothing else is wrong.
    when: (payload) => payload.issues.length === 0,
  });

// Make the two rules available to other files.
module.exports = { updateProfileSchema, changePasswordSchema };
