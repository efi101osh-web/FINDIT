// Load React Native's building blocks.
import { StyleSheet, Text, View } from 'react-native';
// Load the sizes and text styles.
import { radius, spacing, typography } from '../theme';
// Load the colours for each status and report type.
import { CLAIM_STATUS_COLORS, STATUS_COLORS, TYPE_COLORS } from '../theme/statusColors';
// Load the plain-English names.
import { CLAIM_STATUS_LABELS, REPORT_TYPE_LABELS, STATUS_LABELS, labelFor } from '../utils/labels';

// The look to use for an unknown status.
const FALLBACK = STATUS_COLORS.CLOSED;

/** A small coloured pill: the status of a report ("Open", "Possible match", ...). */
export function StatusBadge({ status }) {
  // Pick the colours for this status.
  const look = STATUS_COLORS[status] || FALLBACK;
  // Return the pill.
  return (
    <View style={[styles.pill, { backgroundColor: look.background }]} accessible accessibilityLabel={`Status: ${labelFor(STATUS_LABELS, status)}`}>
      {/* The status name. */}
      <Text style={[styles.text, { color: look.text }]}>{labelFor(STATUS_LABELS, status)}</Text>
    </View>
  );
}

/** The same kind of pill for "Lost" or "Found". */
export function TypeBadge({ reportType }) {
  // Pick the colours for this report type.
  const look = TYPE_COLORS[reportType] || FALLBACK;
  // Return the pill.
  return (
    <View style={[styles.pill, { backgroundColor: look.background }]}>
      {/* The type name. */}
      <Text style={[styles.text, { color: look.text }]}>{labelFor(REPORT_TYPE_LABELS, reportType)}</Text>
    </View>
  );
}

/** The same kind of pill for a claim ("Waiting for review", "Approved", ...). */
export function ClaimStatusBadge({ status }) {
  // Pick the colours for this claim status.
  const look = CLAIM_STATUS_COLORS[status] || FALLBACK;
  // Return the pill.
  return (
    <View style={[styles.pill, { backgroundColor: look.background }]} accessible accessibilityLabel={`Claim status: ${labelFor(CLAIM_STATUS_LABELS, status)}`}>
      {/* The claim status name. */}
      <Text style={[styles.text, { color: look.text }]}>{labelFor(CLAIM_STATUS_LABELS, status)}</Text>
    </View>
  );
}

// The pills' styles.
const styles = StyleSheet.create({
  // pill: a small rounded tag.
  pill: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, alignSelf: 'flex-start' },
  // text: the tag's text style.
  text: { ...typography.caption },
});
