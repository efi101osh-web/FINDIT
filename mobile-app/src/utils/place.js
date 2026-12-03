// Turns a report's place into words. The server sends a zone CODE and an optional detail; the
// zone's NAME comes from the server's own list (GET /meta/options), never from a copy in the app.

// Look up a zone's name from its code.
export function zoneLabel(zones, code) {
  // Find the zone with this code in the list.
  const zone = (zones || []).find((candidate) => candidate.code === code);
  // Return its name, or nothing when it is not found.
  return zone ? zone.label : null;
}

/** "Winslow", "Main library, second floor", or the zone's name when there is no detail. */
export function placeText(zones, code, detail) {
  // A specific detail wins, unless the person said they were not sure.
  if (detail && detail !== 'Not sure which') return detail;
  // Otherwise use the zone's name, or a general fallback.
  return zoneLabel(zones, code) || 'Somewhere on campus';
}

/** A second line that adds the zone name when the detail is a specific place. */
export function placeZoneLine(zones, code, detail) {
  // Look up the zone's name.
  const label = zoneLabel(zones, code);
  // No zone found means no second line.
  if (!label) return null;
  // Only show the zone name when a specific place was given.
  return detail && detail !== 'Not sure which' ? label : null;
}

// Find the whole zone record for a code.
export function zoneByCode(zones, code) {
  // Return it, or nothing when it is not found.
  return (zones || []).find((candidate) => candidate.code === code) || null;
}

/** The place a person must describe for a zone: a pick-list, a required note or an optional note. */
export function detailRule(zones, code) {
  // Find the zone.
  const zone = zoneByCode(zones, code);
  // Return its rule for the detail, or nothing.
  return zone ? zone.detail : null;
}
