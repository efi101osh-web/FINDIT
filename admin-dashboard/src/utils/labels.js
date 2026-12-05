// Turns the backend's codes (OPEN, WALLETS_AND_CARDS, ...) into words a person would write.

// The plain name of each report status.
export const STATUS_LABELS = {
  OPEN: 'Open',
  POTENTIAL_MATCH: 'Potential match',
  UNDER_VERIFICATION: 'Under verification',
  APPROVED_FOR_RETURN: 'Approved for return',
  RETURNED: 'Returned',
  CLOSED: 'Closed',
};

// The statuses in the order they are listed in menus and charts.
export const STATUS_ORDER = ['OPEN', 'POTENTIAL_MATCH', 'UNDER_VERIFICATION', 'APPROVED_FOR_RETURN', 'RETURNED', 'CLOSED'];

// The plain name of each claim status.
export const CLAIM_STATUS_LABELS = {
  PENDING: 'Waiting',
  UNDER_REVIEW: 'Being reviewed',
  NEEDS_MORE_INFORMATION: 'More information needed',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
};

// The claim statuses the prototype really uses, in the order they appear in the filter menu.
export const CLAIM_STATUS_ORDER = ['PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN'];

// The plain name of each role.
export const ROLE_LABELS = { user: 'User', admin: 'Administrator', recovery_officer: 'Recovery officer' };

// "WALLETS_AND_CARDS" becomes "Wallets and cards".
export function humanize(code) {
  // Nothing to turn into words.
  if (!code) return '';
  // Lower-case it and swap the underscores for spaces.
  const words = String(code).toLowerCase().replace(/_/g, ' ');
  // Start the sentence with a capital letter.
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// The name of a campus place from its code, using the list the backend sends.
export function placeLabel(zones, code) {
  // Find the place in the list.
  const zone = (zones || []).find((candidate) => candidate.code === code);
  // Use its proper name, or make one up from the code.
  return zone ? zone.label : humanize(code);
}

// A date such as "2026-12-03T10:15:00.000Z" shown as "3 Dec 2026".
export function formatDate(iso) {
  // No date.
  if (!iso) return '';
  // Read the date.
  const date = new Date(iso);
  // Not a real date.
  if (Number.isNaN(date.getTime())) return '';
  // Show day, short month and year in a fixed style, so it reads the same on every computer.
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
