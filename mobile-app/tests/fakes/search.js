// THE PRETEND SERVER'S BROWSE AND SEARCH, used only by the tests. It follows the real server's rules
// (backend/src/services/itemSearch.js, documentation/API_CONTRACT.md section 8.2): every word must match,
// partial words work, letter case is ignored, only PUBLIC fields are searched, closed reports are never
// listed, and there are four sorts.

// The statuses that count as active.
const ACTIVE = ['OPEN', 'POTENTIAL_MATCH', 'UNDER_VERIFICATION', 'APPROVED_FOR_RETURN'];
// The statuses that may be browsed (active plus returned).
const BROWSABLE = [...ACTIVE, 'RETURNED'];
// At most five words are used.
export const MAX_WORDS = 5;

// Split typed text into lower-case words.
export function splitWords(text) {
  // Lower-case it, split on spaces and drop the empty pieces.
  const words = String(text || '').toLowerCase().split(/\s+/).filter(Boolean);
  // Remove repeats and keep only the first few.
  return [...new Set(words)].slice(0, MAX_WORDS);
}

// The four ways to sort.
const SORTS = {
  // Newest reports first, with the id as the tie-breaker.
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
  // Oldest reports first.
  oldest: (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  // Most recent event date first.
  eventNewest: (a, b) => b.dateOccurred.localeCompare(a.dateOccurred) || SORTS.newest(a, b),
  // Oldest event date first.
  eventOldest: (a, b) => a.dateOccurred.localeCompare(b.dateOccurred) || SORTS.oldest(a, b),
};

// Cut a date text down to the day.
const day = (iso) => String(iso).slice(0, 10);

/** PUBLIC text only: never the private details or the storage location. */
function publicText(record, zones) {
  // Find the record's zone in the list.
  const zone = (zones || []).find((candidate) => candidate.code === record.generalLocation);
  // Join the public text fields.
  return [record.title, record.description, record.brand, record.locationDetail, zone ? zone.label : '']
    // Drop the empty ones.
    .filter(Boolean)
    // Put them in one text, with line breaks between.
    .join('\n')
    // In lower case.
    .toLowerCase();
}

// Turn a stored report into a list card.
export function toCard(record) {
  // Pick the public fields.
  const { id, reportType, title, category, colour, generalLocation, locationDetail, dateOccurred, status, image, isMine, createdAt } = record;
  // Return the card, tidying missing values.
  return { id, reportType, title, category, colour, generalLocation, locationDetail: locationDetail || null, dateOccurred, status, image: image || null, isMine: Boolean(isMine), createdAt };
}

// Cut a list into one page and add the paging details.
function paginate(records, { page = 1, limit = 20 }) {
  // Count all the records.
  const total = records.length;
  // Return the page.
  return {
    // The cards for the requested page.
    items: records.slice((page - 1) * limit, page * limit).map(toCard),
    // The paging details.
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

/** Everyone's reports (public cards). */
export function browse(records, zones, query = {}) {
  // Read the filters.
  const { q, reportType, category, colour, location, status, dateFrom, dateTo, sort = 'newest' } = query;
  // Split the search text into words.
  const words = splitWords(q);
  // Work out which statuses are allowed.
  const allowed = status ? (BROWSABLE.includes(status) ? [status] : []) : ACTIVE;
  // Keep the records that pass every check.
  const found = records.filter((record) => {
    // Wrong status: drop it.
    if (!allowed.includes(record.status)) return false;
    // Wrong type: drop it.
    if (reportType && record.reportType !== reportType) return false;
    // Wrong category: drop it.
    if (category && record.category !== category) return false;
    // Wrong colour: drop it.
    if (colour && record.colour !== colour) return false;
    // Wrong zone: drop it.
    if (location && record.generalLocation !== location) return false;
    // Too early: drop it.
    if (dateFrom && day(record.dateOccurred) < day(dateFrom)) return false;
    // Too late: drop it.
    if (dateTo && day(record.dateOccurred) > day(dateTo)) return false;
    // When words were typed,
    if (words.length > 0) {
      // build the searchable public text,
      const text = publicText(record, zones);
      // and every word must appear in it.
      if (!words.every((word) => text.includes(word))) return false;
    }
    // It passed every check.
    return true;
  });
  // Sort the results.
  found.sort(SORTS[sort] || SORTS.newest);
  // Return the requested page.
  return paginate(found, query);
}

/** My reports: only mine, closed ones included, newest first. */
export function mine(records, query = {}) {
  // Read the filters.
  const { reportType, status } = query;
  // Keep only my records that pass the filters, newest first.
  const found = records
    .filter((record) => record.isMine && (!reportType || record.reportType === reportType) && (!status || record.status === status))
    .sort(SORTS.newest);
  // Return the requested page.
  return paginate(found, query);
}
