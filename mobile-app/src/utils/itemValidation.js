// The checks on the report form, and the conversion of the form into what the server expects.
// The rules are the SAME as the server's (backend/src/validators/itemValidators.js and
// backend/src/config/campusLocations.js). They give instant feedback; the server re-checks everything
// and its answer is the one that counts. tests/itemValidation.test.js compares the two.

// Load the helper that finds the place-detail rule for a zone.
import { detailRule } from './place';

// The wording that means "the person is not sure which place".
export const NOT_SURE_WHICH = 'Not sure which';
// The longest place detail that is allowed.
export const MAX_DETAIL_LENGTH = 80;
// The number of milliseconds in one day.
const DAY_MS = 24 * 60 * 60 * 1000;
// Matches any control character (hidden, unprintable characters).
const CONTROL = /[\u0000-\u001F\u007F]/;
// Matches control characters except line breaks (line breaks are fine in long text).
const CONTROL_EXCEPT_NEWLINES = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

/** Today's date as the phone shows it, in the form the server wants: "2026-11-25". */
export function localIsoDate(date = new Date()) {
  // Month from 1 to 12, padded to two digits.
  const month = String(date.getMonth() + 1).padStart(2, '0');
  // Day of the month, padded to two digits.
  const day = String(date.getDate()).padStart(2, '0');
  // Join year, month and day with dashes.
  return `${date.getFullYear()}-${month}-${day}`;
}

/** The date `days` before `now` (phone time), as "YYYY-MM-DD". */
export function daysBeforeIso(days, now = new Date()) {
  // Start from midnight of the given day.
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // Step back by the chosen number of days.
  base.setDate(base.getDate() - days);
  // Return it as text.
  return localIsoDate(base);
}

// Check one text box; return a problem sentence, or nothing when it is fine.
function textProblem(label, raw, { min, max, required = false, newlines = false }) {
  // Tidy the text (empty when missing).
  const text = String(raw || '').trim();
  // Empty is only a problem when the box is required.
  if (text.length === 0) return required ? `Enter ${label.toLowerCase()}.` : null;
  // Shorter than allowed.
  if (text.length < min) return `${label} must be at least ${min} characters.`;
  // Longer than allowed.
  if (text.length > max) return `${label} must be at most ${max} characters.`;
  // Hidden control characters are not allowed (line breaks only where permitted).
  if ((newlines ? CONTROL_EXCEPT_NEWLINES : CONTROL).test(text)) return `${label} contains characters that are not allowed.`;
  // Nothing is wrong.
  return null;
}

// Check the date; return a problem sentence, or nothing when it is fine.
function dateProblem(raw, nowMs) {
  // Tidy the text.
  const value = String(raw || '').trim();
  // Nothing was chosen.
  if (!value) return 'Choose the date.';
  // The date must look like year-month-day.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return 'Use the date format YYYY-MM-DD, for example 2026-11-14.';
  // Turn it into a date at midnight UTC.
  const parsed = new Date(`${value}T00:00:00.000Z`);
  // Reject impossible dates such as 31 February.
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) return 'That date does not exist.';
  // No more than one day ahead (this allows for time zones).
  if (parsed.getTime() > nowMs + DAY_MS) return 'The date cannot be in the future.';
  // No more than a year back.
  if (parsed.getTime() < nowMs - 365 * DAY_MS) return 'The date cannot be more than a year ago.';
  // Nothing is wrong.
  return null;
}

// Check the place (zone and detail); return a problem sentence, or nothing.
function placeProblem(zones, zoneCode, detailRaw) {
  // Find this zone's rule for the detail.
  const rule = detailRule(zones, zoneCode);
  // Tidy the detail text.
  const detail = String(detailRaw || '').trim();
  // A zone with no rule needs nothing more.
  if (!rule) return null;
  // This zone offers a fixed pick-list.
  if (rule.mode === 'LIST') {
    // A choice is required.
    if (!detail) return `Choose one. ${rule.hint}`;
    // It must be one of the listed places.
    return rule.options.includes(detail) ? null : 'Choose one of the listed places.';
  }
  // A free-text zone: empty is fine unless a note is required.
  if (!detail) return rule.mode === 'REQUIRED_TEXT' ? `Please add a short description. ${rule.hint}` : null;
  // At least 3 characters.
  if (detail.length < 3) return 'Location detail must be at least 3 characters.';
  // Not too long.
  if (detail.length > MAX_DETAIL_LENGTH) return `Location detail must be at most ${MAX_DETAIL_LENGTH} characters.`;
  // No hidden control characters.
  if (CONTROL.test(detail)) return 'Location detail contains characters that are not allowed.';
  // Nothing is wrong.
  return null;
}

/** Returns { field: message } for everything wrong (an empty object when the form is fine). */
export function validateReport(values, zones, now = Date.now()) {
  // Collect the problems here, keyed by field name.
  const errors = {};
  // A small helper that records a problem only when there really is one.
  const set = (field, message) => {
    // Only record real messages.
    if (message) errors[field] = message;
  };
  // Check the item name.
  set('title', textProblem('Item name', values.title, { min: 3, max: 80, required: true }));
  // A category must be chosen.
  set('category', values.category ? null : 'Choose a category.');
  // A colour must be chosen.
  set('colour', values.colour ? null : 'Choose a colour.');
  // Check the description (line breaks are allowed).
  set('description', textProblem('Description', values.description, { min: 10, max: 1000, required: true, newlines: true }));
  // Check the optional brand.
  set('brand', textProblem('Brand', values.brand, { min: 1, max: 40 }));
  // A zone must be chosen and must exist.
  if (!values.generalLocation || !detailRule(zones, values.generalLocation)) {
    // No valid zone chosen: ask for one.
    set('generalLocation', 'Choose the place.');
  } else {
    // Check the place detail that goes with the zone.
    set('locationDetail', placeProblem(zones, values.generalLocation, values.locationDetail));
  }
  // Check the date.
  set('dateOccurred', dateProblem(values.dateOccurred, now));
  // Check the optional private details.
  set('privateDetails', textProblem('Private details', values.privateDetails, { min: 1, max: 1000, newlines: true }));
  // Only found reports have a storage location.
  if (values.reportType === 'FOUND') {
    // Check the storage location.
    set('privateStorageLocation', textProblem('Storage location', values.privateStorageLocation, { min: 1, max: 200 }));
  }
  // Return all the problems found.
  return errors;
}

// Turn any value into tidied text.
const trimmed = (value) => String(value || '').trim();

/** The body for POST /items. Optional boxes left empty are simply not sent. */
export function buildCreateBody(values) {
  // The fields every report must send.
  const body = {
    // Lost or found.
    reportType: values.reportType,
    // The item name, tidied.
    title: trimmed(values.title),
    // The chosen category.
    category: values.category,
    // The description, tidied.
    description: trimmed(values.description),
    // The chosen colour.
    colour: values.colour,
    // The chosen zone.
    generalLocation: values.generalLocation,
    // The date it was lost or found.
    dateOccurred: trimmed(values.dateOccurred),
    // The time of day, or UNKNOWN when none was chosen.
    approximateTime: values.approximateTime || 'UNKNOWN',
  };
  // Add the brand only when something was typed.
  // Photos that were already uploaded (up to three).
  if (values.images && values.images.length > 0) body.images = values.images.map(({ url, publicId }) => ({ url, publicId }));
  // Add the brand when something was typed.
  if (trimmed(values.brand)) body.brand = trimmed(values.brand);
  // Add the place detail only when something was typed.
  if (trimmed(values.locationDetail)) body.locationDetail = trimmed(values.locationDetail);
  // Add the private details only when something was typed.
  if (trimmed(values.privateDetails)) body.privateDetails = trimmed(values.privateDetails);
  // Found reports also send where the item is kept.
  if (values.reportType === 'FOUND') {
    // Whether the item was handed to the office.
    body.handedToOffice = Boolean(values.handedToOffice);
    // Add the storage location only when something was typed.
    if (trimmed(values.privateStorageLocation)) body.privateStorageLocation = trimmed(values.privateStorageLocation);
  }
  // Return the finished request body.
  return body;
}

/** The form's values for an existing report (the owner's view), ready to edit. */
export function valuesFromItem(item) {
  // Copy each saved field into the form, using empty text where there is none.
  return {
    reportType: item.reportType,
    title: item.title,
    category: item.category,
    colour: item.colour,
    description: item.description,
    brand: item.brand || '',
    generalLocation: item.generalLocation,
    locationDetail: item.locationDetail || '',
    // Keep only the date part (year-month-day).
    dateOccurred: String(item.dateOccurred).slice(0, 10),
    approximateTime: item.approximateTime || 'UNKNOWN',
    privateDetails: item.privateDetails || '',
    handedToOffice: Boolean(item.handedToOffice),
    privateStorageLocation: item.privateStorageLocation || '',
    // The photos the report already has.
    images: (item.images || []).map(({ url, publicId }) => ({ url, publicId })),
  };
}

// A blank form for a new report of the chosen type.
export const emptyValues = (reportType = 'LOST') => ({
  reportType,
  title: '',
  // Nothing is chosen yet.
  category: null,
  colour: null,
  description: '',
  brand: '',
  // No place is chosen yet.
  generalLocation: null,
  locationDetail: '',
  dateOccurred: '',
  // The time of day starts as "not sure".
  approximateTime: 'UNKNOWN',
  privateDetails: '',
  // No photos yet.
  images: [],
  // Not handed to the office yet.
  handedToOffice: false,
  privateStorageLocation: '',
});

/**
 * The body for PATCH /items/:id: ONLY what changed. A box the person emptied is sent as null
 * (the server's way of saying "remove this"). reportType can never change.
 */
export function buildUpdateBody(item, values) {
  // Will hold only the fields that changed.
  const changes = {};
  // A helper for required text boxes: record the tidied text when it changed.
  const text = (field, itemValue = item[field]) => {
    // Tidy the typed text.
    const now = trimmed(values[field]);
    // Record it only when it differs from the saved report.
    if (now !== trimmed(itemValue)) changes[field] = now;
  };
  // A helper for optional boxes: an emptied box is sent as null (meaning remove it).
  const optional = (field) => {
    // Tidy the typed text.
    const now = trimmed(values[field]);
    // Record it only when it changed; empty means remove.
    if (now !== trimmed(item[field])) changes[field] = now || null;
  };
  // Compare the item name.
  text('title');
  // Compare the description.
  text('description');
  // Compare the brand.
  optional('brand');
  // Compare the private details.
  optional('privateDetails');
  // Compare the choice fields: category, colour and time of day.
  for (const field of ['category', 'colour', 'approximateTime']) if (values[field] !== item[field]) changes[field] = values[field];
  // Compare the date.
  if (trimmed(values.dateOccurred) !== String(item.dateOccurred).slice(0, 10)) changes.dateOccurred = trimmed(values.dateOccurred);

  // Tidy the typed place detail.
  const detail = trimmed(values.locationDetail);
  // The zone changed.
  if (values.generalLocation !== item.generalLocation) {
    // Send the new zone.
    changes.generalLocation = values.generalLocation;
    // Send the detail too when there is one.
    if (detail) changes.locationDetail = detail; // the server drops the old detail on a zone change
  } else if (detail !== trimmed(item.locationDetail)) {
    // Same zone: send the detail only when it changed (empty means remove).
    changes.locationDetail = detail || null;
  }

  // Photos: send the whole new list when it is not the same list in the same order.
  const sameIds = (list) => (list || []).map((photo) => photo.publicId).join('|');
  // Compare by the photos' ids.
  if (sameIds(values.images) !== sameIds(item.images)) changes.images = (values.images || []).map(({ url, publicId }) => ({ url, publicId }));

  // Found reports also have storage fields.
  if (item.reportType === 'FOUND') {
    // Compare whether it was handed to the office.
    if (Boolean(values.handedToOffice) !== Boolean(item.handedToOffice)) changes.handedToOffice = Boolean(values.handedToOffice);
    // Compare the storage location.
    optional('privateStorageLocation');
  }
  // Return only the changes.
  return changes;
}
