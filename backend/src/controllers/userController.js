// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Helper that sends the standard success reply.
const { sendSuccess } = require('../utils/respond');
// Helper that picks which user fields are safe to send.
const { toUserView } = require('../utils/serializers');

// Builds the profile handlers; `users` is the user service.
function createUserController({ users }) {
  // Hand back the three request handlers.
  return {
    // GET /users/me: my profile.
    me(req, res) {
      // Reply with the logged-in user (never the password hash).
      sendSuccess(res, { user: toUserView(req.user) });
    },
    // PATCH /users/me: change my profile details.
    async updateMe(req, res) {
      // Save the changes to the signed-in user's profile.
      const user = await users.updateProfile(req.user._id, req.valid.body);
      // Reply with the updated profile.
      sendSuccess(res, { user: toUserView(user) });
    },
    // PATCH /users/me/password: change my password.
    async changePassword(req, res) {
      // Check the current password, then store the new one.
      await users.changePassword(req.user._id, req.valid.body);
      // Reply with a plain confirmation message.
      sendSuccess(res, { message: 'Password updated.' });
    },
  };
}

// Make this builder available to other files.
module.exports = createUserController;
