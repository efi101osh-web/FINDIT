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
