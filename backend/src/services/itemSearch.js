// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Turns the browse/search request into a database query. Kept separate from the database code
// so it can be tested without a database.
//
// Safety rules (see documentation/DECISIONS.md D-037):
//   * The typed text is ESCAPED before it goes into a pattern, so characters such as . * ( ) [ ]
//     are plain letters, never a pattern. That also makes slow "catastrophic" patterns impossible.
//   * Only PUBLIC fields are searched: title, description, brand and the place. The private
//     details and the private storage location are never part of a search, so a person cannot
//     guess a secret by searching for it.
//   * CLOSED reports never match, whatever the request says.

// Load which statuses count as active and which may be browsed.
const { ACTIVE_ITEM_STATUSES, BROWSABLE_ITEM_STATUSES } = require('../config/constants');
// Load the campus zones, because zone names are searchable.
const { LOCATION_ZONES } = require('../config/campusLocations');

// The most words of a search that are used.
const MAX_WORDS = 5; // a search of many words is cut to the first few, to keep the query cheap

// Makes special pattern characters harmless by putting a backslash in front of them.
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** "Black  Headphones" -> ["black", "headphones"] (lower case, no repeats, at most MAX_WORDS) */
function splitWords(text) {
  // Lower-case the text, split it at spaces and drop empty pieces.
  const words = String(text || '').toLowerCase().split(/\s+/).filter(Boolean);
  // Remove repeats and keep only the first few words.
  return [...new Set(words)].slice(0, MAX_WORDS);
}

/** The zones whose NAME contains the word, e.g. "hall" finds both halls-of-residence zones. */
function zoneCodesMatching(word) {
  // Keep the zones whose name contains the word, and hand back their codes.
  return LOCATION_ZONES.filter((zone) => zone.label.toLowerCase().includes(word)).map((zone) => zone.code);
}

/** Every word must match somewhere (title, description, brand, place detail, or the zone's name). */
function buildTextFilter(q) {
  // Break the typed text into words.
  const words = splitWords(q);
  // Make one condition per word; every one of them must hold.
  return words.map((word) => {
    // A case-insensitive match for the word, with special characters made harmless.
    const matches = { $regex: escapeRegex(word), $options: 'i' };
    // The zones whose name contains this word.
    const places = zoneCodesMatching(word);
    // One condition for this word.
    return {
      // The word may match any one of these places.
      $or: [
        // It may be in the title,
        { title: matches },
        // or in the description,
        { description: matches },
        // or in the brand,
        { brand: matches },
        // or in the place inside a zone,
        { locationDetail: matches },
        // or be part of a zone's name.
        ...(places.length > 0 ? [{ generalLocation: { $in: places } }] : []),
      ],
    };
  });
}

// Turns the browse request into a database filter.
function buildBrowseFilter({ q, reportType, category, colour, location, status, dateFrom, dateTo } = {}) {
  // The validator already refuses CLOSED. As a second safety belt, a status that may not be browsed
  // (CLOSED, or anything unknown) matches NOTHING rather than being allowed through.
  let statusFilter = { $in: ACTIVE_ITEM_STATUSES };
  // A chosen status must be browsable; otherwise match nothing.
  if (status) statusFilter = BROWSABLE_ITEM_STATUSES.includes(status) ? status : { $in: [] };
  // Start with the status condition.
  const filter = { status: statusFilter };
  // Only lost or only found, when chosen.
  if (reportType) filter.reportType = reportType;
  // Only this category, when chosen.
  if (category) filter.category = category;
  // Only this colour, when chosen.
  if (colour) filter.colour = colour;
  // Only this campus zone, when chosen.
  if (location) filter.generalLocation = location;
  // A date range was asked for.
  if (dateFrom || dateTo) {
    // Start with an empty date condition.
    filter.dateOccurred = {};
    // On or after the start date.
    if (dateFrom) filter.dateOccurred.$gte = dateFrom;
    // On or before the end date.
    if (dateTo) filter.dateOccurred.$lte = dateTo; // stored at midnight, so this includes that whole day
  }
  // Build the word conditions when there is search text.
  const text = q ? buildTextFilter(q) : [];
  // Every word condition must hold.
  if (text.length > 0) filter.$and = text;
  // Hand back the finished filter.
  return filter;
}

// Turns the administrator's report-list request into a database filter. Unlike the public browse
// list it may show ANY status, CLOSED included, because administrators manage every report. The
// search text still goes through the same escaping and only searches the public fields.
function buildAdminFilter({ q, reportType, status } = {}) {
  // Start with no conditions, so every report matches.
  const filter = {};
  // Only lost or only found, when chosen.
  if (reportType) filter.reportType = reportType;
  // Only this status, when chosen.
  if (status) filter.status = status;
  // Build the word conditions when there is search text.
  const text = q ? buildTextFilter(q) : [];
  // Every word condition must hold.
  if (text.length > 0) filter.$and = text;
  // Hand back the finished filter.
  return filter;
}

// The id is the final tie-breaker so that paging never repeats or skips a report.
const SORT_ORDERS = Object.freeze({
  // Newest reports first.
  newest: { createdAt: -1, _id: -1 },
  // Oldest reports first.
  oldest: { createdAt: 1, _id: 1 },
  // By the day it happened, newest first.
  eventNewest: { dateOccurred: -1, createdAt: -1, _id: -1 },
  // By the day it happened, oldest first.
  eventOldest: { dateOccurred: 1, createdAt: 1, _id: 1 },
});

// Picks the chosen order, or newest first if it is unknown.
const sortFor = (sort) => SORT_ORDERS[sort] || SORT_ORDERS.newest;

// Make these available to other files.
module.exports = { escapeRegex, splitWords, zoneCodesMatching, buildBrowseFilter, buildAdminFilter, sortFor, MAX_WORDS };
