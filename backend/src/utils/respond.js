// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// One place that builds the standard success reply (documentation/API_CONTRACT.md 1.1).

// Sends the standard success reply: success, the data, and optional paging details.
function sendSuccess(res, data, { status = 200, meta } = {}) {
  // Build the reply body.
  const body = { success: true, data };
  // Add the paging details when there are some.
  if (meta) body.meta = meta;
  // Send it with the chosen status (200 unless told otherwise).
  return res.status(status).json(body);
}

// Make the helper available to other files.
module.exports = { sendSuccess };
