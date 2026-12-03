// Load React Native's building blocks.
import { StyleSheet, Text, View } from 'react-native';
// Load a single pill.
import Chip from './Chip';
// Load the colours, sizes and text styles.
import { colors, spacing, typography } from '../theme';

/** A row of pills where exactly one can be chosen. `options` is [{ value, label }]. */
export default function ChoiceChips({ label, options, value, onChange, error, style }) {
  // Return the labelled row of pills.
  return (
    <View style={[styles.wrap, style]}>
      {/* Show the label when there is one. */}
      {label ? <Text style={styles.label}>{label}</Text> : null}
      {/* The row of pills. */}
      <View style={styles.row}>
        {/* Make one pill for each option. */}
        {options.map((option) => (
          // A pill that is highlighted when it is the chosen value; tapping it reports the choice.
          <Chip key={String(option.value)} label={option.label} selected={option.value === value} onPress={() => onChange(option.value)} />
        ))}
      </View>
      {/* Show the error message when there is one. */}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

// The group's styles.
const styles = StyleSheet.create({
  // wrap: space below the group.
  wrap: { marginBottom: spacing.lg },
  // label: the heading text.
  label: { ...typography.subheading, color: colors.text, marginBottom: spacing.sm },
  // row: pills side by side, wrapping onto new lines.
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  // error: small red text.
  error: { ...typography.small, color: colors.errorText, marginTop: spacing.xs },
});
