// Plain-English names for the codes the server sends ("WALLETS_AND_CARDS" -> "Wallets and cards").
// tests/labels.test.js checks that every code the backend can send has a label here.

// Names for the two report types.
export const REPORT_TYPE_LABELS = Object.freeze({ LOST: 'Lost', FOUND: 'Found' });

// Names for the item categories.
export const CATEGORY_LABELS = Object.freeze({
  ELECTRONICS: 'Electronics',
  BAGS: 'Bags',
  WALLETS_AND_CARDS: 'Wallets and cards',
  KEYS: 'Keys',
  CLOTHING: 'Clothing',
  ACCESSORIES: 'Accessories',
  DOCUMENTS: 'Documents',
  BOOKS_AND_STATIONERY: 'Books and stationery',
  SPORTS_EQUIPMENT: 'Sports equipment',
  OTHER: 'Other',
});

// An icon that stands in for the photo until the item has one (photos arrive in Stage 9).
export const CATEGORY_ICONS = Object.freeze({
  ELECTRONICS: 'headset-outline',
  BAGS: 'bag-handle-outline',
  WALLETS_AND_CARDS: 'card-outline',
  KEYS: 'key-outline',
  CLOTHING: 'shirt-outline',
  ACCESSORIES: 'watch-outline',
  DOCUMENTS: 'document-text-outline',
  BOOKS_AND_STATIONERY: 'book-outline',
  SPORTS_EQUIPMENT: 'basketball-outline',
  OTHER: 'cube-outline',
});

// Names for the colours (some entries share a line).
export const COLOUR_LABELS = Object.freeze({
  BLACK: 'Black', WHITE: 'White', GREY: 'Grey', SILVER: 'Silver', RED: 'Red', ORANGE: 'Orange', YELLOW: 'Yellow',
  GREEN: 'Green', BLUE: 'Blue', PURPLE: 'Purple', PINK: 'Pink', BROWN: 'Brown', BEIGE: 'Beige', GOLD: 'Gold',
  MULTICOLOUR: 'Multicolour', OTHER: 'Other colour',
});

// Names for the time-of-day bands.
export const TIME_BAND_LABELS = Object.freeze({
  MORNING: 'Morning (6 am to 12 pm)',
  AFTERNOON: 'Afternoon (12 pm to 5 pm)',
  EVENING: 'Evening (5 pm to 9 pm)',
  NIGHT: 'Night (9 pm to 6 am)',
  UNKNOWN: 'Not sure',
});

// Names for how a person likes to be contacted.
export const CONTACT_PREFERENCE_LABELS = Object.freeze({ IN_APP: 'In the app', EMAIL: 'Email', PHONE: 'Phone' });

// Names for the report statuses.
export const STATUS_LABELS = Object.freeze({
  OPEN: 'Open',
  POTENTIAL_MATCH: 'Possible match',
  UNDER_VERIFICATION: 'Under verification',
  APPROVED_FOR_RETURN: 'Approved for return',
  RETURNED: 'Returned',
  CLOSED: 'Closed',
});

// Names for the claim statuses (all six the server knows; the prototype only uses four of them).
export const CLAIM_STATUS_LABELS = Object.freeze({
  PENDING: 'Waiting for review',
  UNDER_REVIEW: 'Being reviewed',
  NEEDS_MORE_INFORMATION: 'More information needed',
  APPROVED: 'Approved',
  REJECTED: 'Not approved',
  WITHDRAWN: 'Withdrawn',
});

/** Falls back to a tidied version of the code, so an unexpected code never shows as blank. */
export function labelFor(map, code) {
  // If the code has a name in the list, use it.
  if (code in map) return map[code];
  // Otherwise tidy the code into readable words.
  return String(code || '').toLowerCase().replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
}
