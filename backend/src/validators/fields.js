// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Reusable rules for single fields, so every endpoint treats an email or a password
// the same way. Written with Zod (https://zod.dev). Messages are shown to users.

// Load Zod, the library that checks the shape of data.
const { z } = require('zod');
// Load the allowed contact choices.
const { CONTACT_PREFERENCES } = require('../config/constants');

// Clean first (trim spaces, lower-case), THEN check the format. The order matters:
// ` Bob@Example.COM ` becomes `bob@example.com` and is accepted.
const email = z
  // It must be text.
  .string({ error: 'Email must be text.' })
  // Remove surrounding spaces.
  .trim()
  // Make it lower case.
  .toLowerCase()
  // At most 254 characters.
  .max(254, 'Email is too long.')
  // Then check that it looks like an email address.
  .pipe(z.email({ error: 'Enter a valid email address.' }));

// Password rules for NEW passwords: 8 to 72 characters, with a letter and a number.
// The 72 limit is real: bcrypt only reads the first 72 BYTES of a password, so a longer
// one would be silently cut short. We refuse it instead.
const newPassword = z
  // It must be text.
  .string({ error: 'Password must be text.' })
  // At least 8 characters.
  .min(8, 'Password must be at least 8 characters.')
  // At most 72 bytes, which is all bcrypt can read.
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password is too long (72 bytes at most).')
  // It needs at least one letter.
  .refine((value) => /[A-Za-z]/.test(value), 'Password must contain at least one letter.')
  // It needs at least one number.
  .refine((value) => /\d/.test(value), 'Password must contain at least one number.');

// An EXISTING password being typed (login, "current password"): no strength rules,
// only a sane size limit so nobody can make us hash a gigantic string.
const existingPassword = z
  // It must be text.
  .string({ error: 'Password must be text.' })
  // It cannot be empty.
  .min(1, 'Password is required.')
  // At most 200 characters.
  .max(200, 'Password is too long.');

// The rules for a person's name.
const fullName = z
  // It must be text.
  .string({ error: 'Name must be text.' })
  // Remove surrounding spaces.
  .trim()
  // At least 2 characters.
  .min(2, 'Name must be at least 2 characters.')
  // At most 80 characters.
  .max(80, 'Name must be at most 80 characters.')
  // No hidden control characters are allowed.
  .refine((value) => !/[\u0000-\u001F\u007F]/.test(value), 'Name contains characters that are not allowed.');

// The rules for a phone number.
const phoneNumber = z
  // It must be text.
  .string({ error: 'Phone number must be text.' })
  // Remove surrounding spaces.
  .trim()
  // Only digits and + - ( ) and spaces, 7 to 20 characters long.
  .regex(/^[0-9+()\-\s]{7,20}$/, 'Enter a phone number of 7 to 20 digits (you may use + - ( ) and spaces).');

// It must be one of the allowed contact choices.
const contactPreference = z.enum(CONTACT_PREFERENCES, {
  // The message shown when it is not.
  error: `Contact preference must be one of: ${CONTACT_PREFERENCES.join(', ')}.`,
});

// Make the rules available to other files.
module.exports = { email, newPassword, existingPassword, fullName, phoneNumber, contactPreference };
