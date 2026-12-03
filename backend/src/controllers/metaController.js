// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// GET /api/v1/meta/options: the lists of allowed values, so the mobile app and the dashboard
// never hard-code them. Contains no private data, so it needs no login.

// Helper that sends the standard success reply.
const { sendSuccess } = require('../utils/respond');
// Load the lists of allowed values for reports.
const { REPORT_TYPES, CATEGORIES, COLOURS, TIME_BANDS, ITEM_STATUS_LIST, CONTACT_PREFERENCES } = require('../config/constants');
// Load the list of campus zones and their places.
const { LOCATION_ZONES } = require('../config/campusLocations');

// Handler for GET /meta/options.
function getOptions(req, res) {
  // Send every list of allowed values in one reply.
  sendSuccess(res, {
    // The kinds of report (lost or found).
    reportTypes: REPORT_TYPES,
    // The item categories a report can use.
    categories: CATEGORIES,
    // The colours a report can use.
    colours: COLOURS,
    // The rough times of day a report can use.
    timeBands: TIME_BANDS,
    campusLocations: LOCATION_ZONES, // each zone: { code, label, detail: { mode, hint, options? } }
    // How a person prefers to be contacted.
    contactPreferences: CONTACT_PREFERENCES,
    // The statuses a report can have.
    itemStatuses: ITEM_STATUS_LIST,
  });
}

// Make the handler available to other files.
module.exports = { getOptions };
