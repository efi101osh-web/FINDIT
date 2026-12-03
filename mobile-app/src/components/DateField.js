// Load React Native's building blocks.
import { StyleSheet, Text, View } from 'react-native';
// Load a single pill.
import Chip from './Chip';
// Load the text box.
import TextField from './TextField';
// Load the helper that works out the date a number of days ago.
import { daysBeforeIso } from '../utils/itemValidation';
// Load the colours, sizes and text styles.
import { colors, spacing, typography } from '../theme';

// The quick choices: today and the three days before.
const QUICK = [
  // Today.
  { days: 0, label: 'Today' },
  // One day back.
  { days: 1, label: 'Yesterday' },
  // Two days back.
  { days: 2, label: '2 days ago' },
  // Three days back.
  { days: 3, label: '3 days ago' },
];

/** Quick buttons for the last few days, plus a box to type any other date (YYYY-MM-DD). */
export default function DateField({ label, value, onChange, error, now = new Date() }) {
  // Return the date picker.
  return (
    <View style={styles.wrap}>
      {/* The question text. */}
      <Text style={styles.label}>{label}</Text>
      {/* The row of quick buttons. */}
      <View style={styles.row}>
        {/* Make one pill for each quick choice. */}
        {QUICK.map((choice) => {
          // Work out that day's date.
          const date = daysBeforeIso(choice.days, now);
          // A pill that is selected when the chosen date matches.
          return <Chip key={choice.days} label={choice.label} selected={value === date} onPress={() => onChange(date)} />;
        })}
      </View>
      {/* A box for typing any other date. */}
      <TextField
        // The box's label.
        label="Or type a date"
        // The current date text.
        value={value}
        // Update the date when the person types.
        onChangeText={onChange}
        // Show any error.
        error={error}
        // A hint under the box.
        helper="Use the form YYYY-MM-DD, for example 2026-11-14."
        // Faint example text inside the box.
        placeholder="YYYY-MM-DD"
        // Do not capitalise the text.
        autoCapitalize="none"
        // Do not auto-correct the text.
        autoCorrect={false}
        // Show a keyboard with digits and dashes.
        keyboardType="numbers-and-punctuation"
        // Allow at most 10 characters.
        maxLength={10}
        // Extra spacing style.
        style={styles.field}
      />
    </View>
  );
}

// The date field's styles.
const styles = StyleSheet.create({
  // wrap: space below the whole field.
  wrap: { marginBottom: spacing.sm },
  // label: the heading text.
  label: { ...typography.subheading, color: colors.text, marginBottom: spacing.sm },
  // row: pills wrapping side by side.
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  // field: space below the text box.
  field: { marginBottom: spacing.sm },
});
