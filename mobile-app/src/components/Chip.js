// Load React Native's building blocks.
import { Pressable, StyleSheet, Text } from 'react-native';
// Load the colours, sizes and text styles.
import { colors, MIN_TOUCH, radius, spacing, typography } from '../theme';

/** A selectable filter pill ("All", "Lost", "Found"). */
export default function Chip({ label, selected, onPress }) {
  // Return the pill.
  return (
    <Pressable
      // Do this when the pill is tapped.
      onPress={onPress}
      // Tell screen readers that this is a button.
      accessibilityRole="button"
      // Tell screen readers whether it is selected.
      accessibilityState={{ selected }}
      // The spoken label, with ", selected" added when it is chosen.
      accessibilityLabel={`${label}${selected ? ', selected' : ''}`}
      // Use the selected style or the idle style.
      style={[styles.chip, selected ? styles.selected : styles.idle]}
    >
      {/* The label: white on purple when selected, purple otherwise. */}
      <Text style={[typography.subheading, { color: selected ? colors.white : colors.primary }]}>{label}</Text>
    </Pressable>
  );
}

// The pill's styles.
const styles = StyleSheet.create({
  // chip: the pill's shape, size and centring.
  chip: { minHeight: MIN_TOUCH, paddingHorizontal: spacing.lg, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  // selected: a purple fill.
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  // idle: a white fill with a purple border.
  idle: { backgroundColor: colors.surface, borderColor: colors.primary },
});
