// Load React Native's building blocks.
import { StyleSheet, Text, View } from 'react-native';
// Load Ionicons, the free set of small pictures that ships with Expo.
import { Ionicons } from '@expo/vector-icons';
// Load the colours, sizes and text styles.
import { colors, radius, spacing, typography } from '../theme';

/** A message box. `tone="error"` for problems (read out by screen readers), `tone="info"` for notes. */
export default function Notice({ message, tone = 'info' }) {
  // True when this is an error notice.
  const error = tone === 'error';
  // Return the box.
  return (
    <View
      // Pale red for errors, pale purple for notes.
      style={[styles.box, { backgroundColor: error ? colors.errorTint : colors.primaryLight }]}
      // Let screen readers read it as one piece.
      accessible
      // Mark errors as alerts.
      accessibilityRole={error ? 'alert' : undefined}
      // Read errors out at once.
      accessibilityLiveRegion={error ? 'assertive' : 'none'}
    >
      {/* A picture that matches the tone. */}
      <Ionicons name={error ? 'alert-circle-outline' : 'sparkles-outline'} size={20} color={error ? colors.errorText : colors.primary} />
      {/* The message text. */}
      <Text style={[styles.text, { color: error ? colors.errorText : colors.text }]}>{message}</Text>
    </View>
  );
}

// The notice's styles.
const styles = StyleSheet.create({
  // box: a row with a picture and text, inside a rounded box.
  box: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, marginBottom: spacing.lg },
  // text: small text that fills the remaining width.
  text: { ...typography.small, flex: 1 },
});
