// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Thin: take the checked input, call the service, send the standard reply.

// Helper that sends the standard success reply.
const { sendSuccess } = require('../utils/respond');
// Helper that picks which user fields are safe to send.
const { toUserView } = require('../utils/serializers');

// Builds the sign-up and login handlers; `auth` is the auth service.
function createAuthController({ auth }) {
  // The shape of a session reply: the user, the token and when it expires.
  const sessionReply = ({ user, token, expiresIn }) => ({ user: toUserView(user), token, expiresIn });

  // Hand back the three request handlers.
  return {
    // POST /auth/register: create a regular account.
    async register(req, res) {
      // Create the account, then reply 201 (Created) with the session.
      sendSuccess(res, sessionReply(await auth.register(req.valid.body)), { status: 201 });
    },
    // POST /auth/login: log in with email and password.
    async login(req, res) {
      // Check the password, then reply with a new session.
      sendSuccess(res, sessionReply(await auth.login(req.valid.body)));
    },
    // GET /auth/me: who is logged in?
    me(req, res) {
      // Reply with the logged-in user (never the password hash).
      sendSuccess(res, { user: toUserView(req.user) });
    },
  };
}

// Make this builder available to other files.
module.exports = createAuthController;
