// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Creates the FIRST administrator. There is deliberately no public way to become an admin:
// sign-up only ever creates regular users. This runs from your own machine (npm run seed:admin).
//
// Rules:
//   * the email and password must pass the same checks as a normal sign-up
//   * an existing admin is never modified (running it twice is safe, and never resets a password)
//   * an existing REGULAR user is only turned into an admin if you explicitly ask (--promote),
//     and their password is never changed

// Load the User model.
const User = require('../models/User');
// Load the role names.
const { ROLES } = require('../config/constants');
// Load the reusable single-field rules.
const f = require('../validators/fields');

// "<like this>": text from the example file that was never replaced.
const looksLikePlaceholder = (value) => /^\s*<.*>\s*$/.test(String(value));

// Checks one value and stops with a plain message if it is wrong.
function firstProblem(schema, value, label) {
  // The example text was never replaced.
  if (looksLikePlaceholder(value)) {
    // Say exactly what to fix.
    throw new Error(`${label}: it still contains a placeholder in < >. Replace the whole thing, including the < and > signs.`);
  }
  // Run the rule without throwing an error.
  const result = schema.safeParse(value);
  // The value failed the rule.
  if (!result.success) {
    // Report the first problem in plain words.
    throw new Error(`${label}: ${result.error.issues[0].message}`);
  }
  // Hand back the cleaned value.
  return result.data;
}

/**
 * @returns {Promise<{ status: 'created' | 'promoted' | 'already_admin' | 'exists_not_admin', user: object }>}
 */
async function seedAdmin({ email, password, fullName = 'Campus Administrator', passwords, promote = false }) {
  // Check and clean the email.
  const cleanEmail = firstProblem(f.email, email, 'SEED_ADMIN_EMAIL');
  // Check and clean the name.
  const cleanName = firstProblem(f.fullName, fullName, 'SEED_ADMIN_NAME');
  // Check that the password is strong (it is not kept here).
  firstProblem(f.newPassword, password, 'SEED_ADMIN_PASSWORD');

  // Is there already an account with this email?
  const existing = await User.findOne({ email: cleanEmail });

  // There is not: create the administrator.
  if (!existing) {
    // Save the new account.
    const user = await User.create({
      fullName: cleanName,
      email: cleanEmail,
      // Store only the scrambled password.
      passwordHash: await passwords.hash(password),
      // Make it an administrator.
      role: ROLES.ADMIN,
    });
    // Report that it was created.
    return { status: 'created', user };
  }
  // It already is an administrator: change nothing.
  if (existing.role === ROLES.ADMIN) {
    // Report that, changing nothing.
    return { status: 'already_admin', user: existing };
  }
  // A regular account exists, and promotion was not asked for.
  if (!promote) {
    // Report that, changing nothing.
    return { status: 'exists_not_admin', user: existing };
  }
  // Promotion was asked for: make it an administrator.
  existing.role = ROLES.ADMIN;
  // Save it (the password is untouched).
  await existing.save();
  // Report that it was promoted.
  return { status: 'promoted', user: existing };
}

// Make the function available to other files.
module.exports = { seedAdmin };
