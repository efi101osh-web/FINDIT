// Load FINDIT's colours.
import { colors } from './colors';

// Which colours each status badge uses. This is the "design intent" list from
// documentation/ARCHITECTURE.md section 12. tests/contrast.test.js proves every pair is readable.
export const STATUS_COLORS = Object.freeze({
  // A new report: pale purple with purple text.
  OPEN: { background: colors.primaryLight, text: colors.primary },
  // Possible match: pale amber with dark text.
  POTENTIAL_MATCH: { background: colors.warningTint, text: colors.text },
  // Under verification: pale purple with purple text.
  UNDER_VERIFICATION: { background: colors.primaryLight, text: colors.primary },
  // Approved for return: pale green with dark green text.
  APPROVED_FOR_RETURN: { background: colors.successTint, text: colors.successText },
  // Returned: solid green with white text.
  RETURNED: { background: colors.success, text: colors.white },
  // Closed: pale grey with dark text.
  CLOSED: { background: colors.neutralTint, text: colors.text },
});

// Colours for the Lost and Found tags.
export const TYPE_COLORS = Object.freeze({
  // Lost: pale red with red text.
  LOST: { background: colors.errorTint, text: colors.errorText },
  // Found: pale green with dark green text.
  FOUND: { background: colors.successTint, text: colors.successText },
});

// Colours for the claim status badges (same idea: a pale background with dark text, or white on solid green).
export const CLAIM_STATUS_COLORS = Object.freeze({
  // Waiting for review: pale amber with dark text.
  PENDING: { background: colors.warningTint, text: colors.text },
  // Being reviewed: pale purple with purple text.
  UNDER_REVIEW: { background: colors.primaryLight, text: colors.primary },
  // More information needed: pale amber with dark text.
  NEEDS_MORE_INFORMATION: { background: colors.warningTint, text: colors.text },
  // Approved: solid green with white text.
  APPROVED: { background: colors.success, text: colors.white },
  // Not approved: pale red with red text.
  REJECTED: { background: colors.errorTint, text: colors.errorText },
  // Withdrawn: pale grey with dark text.
  WITHDRAWN: { background: colors.neutralTint, text: colors.text },
});
