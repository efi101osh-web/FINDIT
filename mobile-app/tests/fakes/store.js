// THE PRETEND SERVER'S REPORT STORAGE, used only by the tests (it was the app's preview code until Stage 8).
// It follows the real server's rules (who may see, edit and close what; documentation/API_CONTRACT.md
// section 8), so tests of the real app code run against realistic behaviour.

// Load the error type.
import { ApiError } from './httpFail';
// Load the example reports.
import { sampleDetails } from './sampleData';

// Fields that only the owner may see.
const PRIVATE_KEYS = ['privateDetails', 'privateStorageLocation', 'closedAt', 'closeReason'];
// Statuses in which the owner may still edit or close a report.
const EDITABLE_STATUSES = ['OPEN', 'POTENTIAL_MATCH'];
// Fields that only found reports may have.
const FOUND_ONLY = ['handedToOffice', 'privateStorageLocation'];
// Fields that can be copied straight from an edit.
const PLAIN_FIELDS = ['title', 'category', 'description', 'colour', 'brand', 'approximateTime', 'privateDetails', 'handedToOffice', 'privateStorageLocation'];

// The stored reports.
let records = [];
// A counter for new ids.
let counter = 0;

// Put the store back to the example reports.
export function resetPreviewStore() {
  // Copy the example reports.
  records = sampleDetails.map((record) => ({ ...record }));
  // Restart the id counter.
  counter = 0;
}
// Start with fresh example reports.
resetPreviewStore();

// Give tests access to the stored reports.
export const allRecords = () => records;
// The current time as text.
const nowIso = () => new Date().toISOString();
// Build the standard "not found" error.
const notFound = () => new ApiError('Report not found.', { status: 404, code: 'NOT_FOUND' });

/** What the server would send to THIS viewer: someone else's report never shows private fields. */
function view(record) {
  // Copy the record.
  const copy = { ...record };
  // Hide the private fields from other people.
  if (!record.isMine) for (const key of PRIVATE_KEYS) delete copy[key];
  // Return the viewer's version.
  return copy;
}

// Find a record by id.
function find(id) {
  // Look for it.
  const record = records.find((candidate) => candidate.id === id);
  // Missing, or someone else's closed report: not found.
  if (!record || (record.status === 'CLOSED' && !record.isMine)) throw notFound();
  // Return it.
  return record;
}

// Get one report as the viewer would see it.
export function getRecord(id) {
  // Return the viewer's version.
  return view(find(id));
}

// Create a new report from the request body.
export function createRecord(body) {
  // Count another report.
  counter += 1;
  // Take the time.
  const now = nowIso();
  // Is it a found report?
  const found = body.reportType === 'FOUND';
  // Build the new record.
  const record = {
    // A new id.
    id: `p${counter}`,
    // Copy the details from the request.
    reportType: body.reportType,
    title: body.title,
    category: body.category,
    colour: body.colour,
    brand: body.brand || null,
    description: body.description,
    generalLocation: body.generalLocation,
    locationDetail: body.locationDetail || null,
    // Dates are stored as midnight UTC.
    dateOccurred: `${body.dateOccurred}T00:00:00.000Z`,
    approximateTime: body.approximateTime || 'UNKNOWN',
    // A new report is always open.
    status: 'OPEN',
    // The first photo (as a small copy) is shown on the list card; every photo is shown on the details.
    image: body.images && body.images.length > 0 ? { url: body.images[0].url } : null,
    images: (body.images || []).map(({ url, publicId }) => ({ url, publicId })),
    // It belongs to the viewer.
    isMine: true,
    createdAt: now,
    updatedAt: now,
    // The private details.
    privateDetails: body.privateDetails || null,
    // Not closed yet.
    closedAt: null,
    closeReason: null,
  };
  // Found reports also keep the office flag and the storage place.
  if (found) {
    // Whether it was handed to an office.
    record.handedToOffice = Boolean(body.handedToOffice);
    // Where it is kept.
    record.privateStorageLocation = body.privateStorageLocation || null;
  }
  // Put the new report at the top of the list.
  records.unshift(record);
  // Return the viewer's version.
  return view(record);
}

// Refuse unless the viewer owns the report and it is still editable.
function requireEditable(record) {
  // Only the owner may do this.
  if (!record.isMine) throw new ApiError('Only the person who wrote this report can do that.', { status: 403, code: 'FORBIDDEN' });
  // Only open or possible-match reports can be edited.
  if (!EDITABLE_STATUSES.includes(record.status)) throw new ApiError('This report can no longer be edited.', { status: 409, code: 'CONFLICT' });
}

// Edit a report with the changes that were sent.
export function updateRecord(id, changes) {
  // Find it.
  const record = find(id);
  // Check the rules.
  requireEditable(record);
  // Lost reports may not have found-only fields.
  if (record.reportType === 'LOST') {
    // Find any such fields in the request.
    const wrong = FOUND_ONLY.filter((field) => changes[field] !== undefined);
    // If there are any,
    if (wrong.length > 0) {
      // refuse and name them.
      throw new ApiError('Some fields are invalid.', { status: 400, code: 'VALIDATION_ERROR', details: wrong.map((field) => ({ field, message: 'Only found reports can have this.' })) });
    }
  }
  // A new list of photos replaces the old one.
  if (changes.images !== undefined) {
    // Keep the card photo in step with the first photo.
    record.images = changes.images.map(({ url, publicId }) => ({ url, publicId }));
    // Show the first photo on the card, or none.
    record.image = record.images.length > 0 ? { url: record.images[0].url } : null;
  }
  // Copy each plain field that was sent.
  for (const field of PLAIN_FIELDS) if (changes[field] !== undefined) record[field] = changes[field];
  // Update the date when one was sent.
  if (changes.dateOccurred !== undefined) record.dateOccurred = `${changes.dateOccurred}T00:00:00.000Z`;
  // A new zone drops the old place detail.
  if (changes.generalLocation !== undefined && changes.generalLocation !== record.generalLocation) {
    // Use the new zone.
    record.generalLocation = changes.generalLocation;
    // Clear the old detail.
    record.locationDetail = null; // the old detail means nothing in a different zone
  }
  // A new place detail replaces the old one.
  if (changes.locationDetail !== undefined) record.locationDetail = changes.locationDetail;
  // Note the time of the change.
  record.updatedAt = nowIso();
  // Return the viewer's version.
  return view(record);
}

// Close a report, with an optional reason.
export function closeRecord(id, reason) {
  // Find it.
  const record = find(id);
  // Only the owner may close it.
  if (!record.isMine) throw new ApiError('Only the person who wrote this report can do that.', { status: 403, code: 'FORBIDDEN' });
  // Only open or possible-match reports can be closed.
  if (!EDITABLE_STATUSES.includes(record.status)) {
    // Refuse.
    throw new ApiError('This report cannot be closed in its current state.', { status: 409, code: 'INVALID_STATE_TRANSITION' });
  }
  // Mark it closed.
  record.status = 'CLOSED';
  // Note when.
  record.closedAt = nowIso();
  // Keep the reason.
  record.closeReason = reason || null;
  // Note the time of the change.
  record.updatedAt = nowIso();
  // Return the viewer's version.
  return view(record);
}
