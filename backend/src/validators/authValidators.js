// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// The exact shape each authentication endpoint accepts. `strictObject` means any other
// field is REFUSED, which is how "role" can never be sent from a sign-up form.

// Load Zod, the library that checks the shape of data.
const { z } = require('zod');
// Load the reusable single-field rules.
const f = require('./fields');

// What a sign-up request must contain; extra fields are refused.
const registerSchema = z.strictObject({
  // Required: their name.
  fullName: f.fullName,
  // Required: a valid email.
  email: f.email,
  // Required: a strong new password.
  password: f.newPassword,
  // Optional: a phone number.
  phoneNumber: f.phoneNumber.optional(),
  // Optional: how they like to be contacted.
  contactPreference: f.contactPreference.optional(),
});

// What a login request must contain; extra fields are refused.
const loginSchema = z.strictObject({
  // Required: the email.
  email: f.email,
  // Required: any non-empty password (no strength rules when logging in).
  password: f.existingPassword,
});

// Make the two rules available to other files.
module.exports = { registerSchema, loginSchema };
