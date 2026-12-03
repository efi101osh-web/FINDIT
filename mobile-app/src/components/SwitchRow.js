// Load React Native's building blocks.
import { StyleSheet, Switch, Text, View } from 'react-native';
// Load the colours, sizes and text styles.
import { colors, MIN_TOUCH, spacing, typography } from '../theme';

/** A yes/no switch with a label (and optional explanation) beside it. */
export default function SwitchRow({ label, description, value, onValueChange }) {
  // Return the row.
  return (
    <View style={styles.row}>
      {/* The text on the left. */}
      <View style={styles.text}>
        {/* The label. */}
        <Text style={styles.label}>{label}</Text>
        {/* An optional explanation. */}
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
      {/* The switch on the right. */}
      <Switch
        // On or off.
        value={value}
        // Report the new setting when it is flipped.
        onValueChange={onValueChange}
        // The spoken label.
        accessibilityLabel={label}
        // A grey track when off, purple when on.
        trackColor={{ false: colors.inputBorder, true: colors.primary }}
        // A white switch knob.
        thumbColor={colors.white}
      />
    </View>
  );
}

// The row's styles.
const styles = StyleSheet.create({
  // row: the label and the switch side by side.
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: MIN_TOUCH, marginBottom: spacing.lg },
  // text: the text takes the remaining width.
  text: { flex: 1 },
  // label: the main text.
  label: { ...typography.subheading, color: colors.text },
  // description: smaller grey text.
  description: { ...typography.small, color: colors.muted, marginTop: 2 },
});
