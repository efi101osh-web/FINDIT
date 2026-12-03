// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// The rules for a user managing their OWN account.

// Load the User model.
const User = require('../models/User');
// Load the error type used to refuse a request.
const ApiError = require('../utils/ApiError');

// The only fields a user may change about themselves (email, role and status are not here).
const EDITABLE_PROFILE_FIELDS = ['fullName', 'phoneNumber', 'contactPreference'];

// Builds the profile logic from the password helper.
function createUserService({ passwords }) {
  // Hand back the two actions.
  return {
    // Change the allowed profile fields for one user.
    async updateProfile(userId, changes) {
      // Load the person from the database.
      const user = await User.findById(userId);
      // The account no longer exists: treat it as logged out.
      if (!user) throw ApiError.unauthenticated();

      // Go through the fields a user may change.
      for (const field of EDITABLE_PROFILE_FIELDS) {
        // Skip fields that were not sent.
        if (changes[field] === undefined) continue;
        // `null` means "clear it"; assigning undefined removes the field from the document.
        user[field] = changes[field] === null ? undefined : changes[field];
      }
      // Save to the database (this re-runs the model's checks).
      await user.save();
      // Hand back the updated account.
      return user;
    },

    // Change a user's password after checking the old one.
    async changePassword(userId, { currentPassword, newPassword }) {
      // Load the person together with their current password hash.
      const user = await User.findById(userId).select('+passwordHash');
      // The account no longer exists: treat it as logged out.
      if (!user) throw ApiError.unauthenticated();

      // The current password is wrong.
      if (!(await passwords.verify(currentPassword, user.passwordHash))) {
        // Reported as a validation problem (not 401) so an app does not mistake it for an expired login.
        throw ApiError.validation([{ field: 'currentPassword', message: 'Current password is incorrect.' }]);
      }
      // Store the scrambled new password.
      user.passwordHash = await passwords.hash(newPassword);
      // Save it to the database.
      await user.save();
    },
  };
}

// Make this builder available to other files.
module.exports = createUserService;
