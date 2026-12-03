// Checks on the sign-up and login forms. They give instant feedback and use the SAME rules and
// wording as the server (backend/src/validators/fields.js), but they are only a convenience:
// the server always re-checks everything, and its answer is the one that counts.

// The shape an email address must have: something@something.something.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// bcrypt (the server's password hasher) reads only the first 72 BYTES, so the server refuses more.
const byteLength = (text) => new TextEncoder().encode(text).length;

// Check a person's name.
export function validateName(value) {
  // Tidy the text (empty when missing).
  const name = String(value || '').trim();
  // Too short.
  if (name.length < 2) return 'Name must be at least 2 characters.';
  // Too long.
  if (name.length > 80) return 'Name must be at most 80 characters.';
  // Valid: no error message.
  return null;
}

// Check an email address.
export function validateEmail(value) {
  // Tidy the text.
  const email = String(value || '').trim();
  // Nothing was typed.
  if (email.length === 0) return 'Enter your email address.';
  // Too long or the wrong shape.
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) return 'Enter a valid email address.';
  // Valid: no error message.
  return null;
}

/** For a NEW password (sign-up). */
export function validateNewPassword(value) {
  // Make sure we have text.
  const password = String(value || '');
  // At least 8 characters.
  if (password.length < 8) return 'Password must be at least 8 characters.';
  // No more than 72 bytes (the limit of the password scrambler).
  if (byteLength(password) > 72) return 'Password is too long (72 bytes at most).';
  // At least one letter.
  if (!/[A-Za-z]/.test(password)) return 'Password must contain at least one letter.';
  // At least one number.
  if (!/\d/.test(password)) return 'Password must contain at least one number.';
  // Valid: no error message.
  return null;
}

/** For an EXISTING password (log in): no strength rules, it just must be there. */
export function validateExistingPassword(value) {
  // Make sure we have text.
  const password = String(value || '');
  // Something must be typed.
  if (password.length === 0) return 'Enter your password.';
  // Stop absurdly long input.
  if (password.length > 200) return 'Password is too long.';
  // Valid: no error message.
  return null;
}

// Gather the non-empty messages into one object keyed by field name.
const collect = (checks) => {
  // Start with no errors.
  const errors = {};
  // Keep each message that is not empty.
  for (const [field, message] of Object.entries(checks)) if (message) errors[field] = message;
  // Return the errors.
  return errors;
};

/** Returns an object of { field: message } (empty when everything is fine). */
export const validateLogin = ({ email, password }) =>
  collect({ email: validateEmail(email), password: validateExistingPassword(password) });

// Check the sign-up form: name, email and new password.
export const validateRegister = ({ fullName, email, password }) =>
  collect({ fullName: validateName(fullName), email: validateEmail(email), password: validateNewPassword(password) });

// ---- the profile (same rules as backend/src/validators/fields.js and userValidators.js) ----------

// The shape a phone number must have: 7 to 20 digits, plus + - ( ) and spaces.
const PHONE_PATTERN = /^[0-9+()\-\s]{7,20}$/;

/** A phone number is optional; if given it must look like one. */
export function validatePhone(value) {
  // Tidy the text.
  const phone = String(value || '').trim();
  // A phone number is optional.
  if (phone.length === 0) return null;
  // Valid, or an explanation of what is wrong.
  return PHONE_PATTERN.test(phone) ? null : 'Enter a phone number of 7 to 20 digits (you may use + - ( ) and spaces).';
}

// Check the profile form: name and phone number.
export const validateProfile = ({ fullName, phoneNumber }) => collect({ fullName: validateName(fullName), phoneNumber: validatePhone(phoneNumber) });

// Check the change-password form.
export function validateChangePassword({ currentPassword, newPassword, confirm }) {
  // Return the messages for each field.
  return collect({
    currentPassword: validateExistingPassword(currentPassword),
    newPassword: validateNewPassword(newPassword) || (newPassword === currentPassword ? 'The new password must be different from the current one.' : null),
    confirm: newPassword === confirm ? null : 'The two new passwords do not match.',
  });
}

/** The body for PATCH /users/me: only what changed. An emptied phone number is sent as null ("remove it"). */
export function buildProfileChanges(user, { fullName, phoneNumber, contactPreference }) {
  // Will hold only the fields that changed.
  const changes = {};
  // The name changed: include it.
  if (String(fullName || '').trim() !== String(user.fullName || '').trim()) changes.fullName = String(fullName).trim();
  // Tidy the phone number.
  const phone = String(phoneNumber || '').trim();
  // The phone number changed: include it (empty means remove it).
  if (phone !== String(user.phoneNumber || '').trim()) changes.phoneNumber = phone || null;
  // The contact preference changed: include it.
  if (contactPreference !== user.contactPreference) changes.contactPreference = contactPreference;
  // Return only the changes.
  return changes;
}
