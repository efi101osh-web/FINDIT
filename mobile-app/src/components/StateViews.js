// Load React Native's building blocks.
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
// Load Ionicons, the free set of small pictures that ships with Expo.
import { Ionicons } from '@expo/vector-icons';
// Load the button.
import Button from './Button';
// Load the colours, sizes and text styles.
import { colors, spacing, typography } from '../theme';

// The three situations every data screen must handle: loading, nothing to show, and failure.

// Shows a spinner and a message while data loads.
export function LoadingView({ message = 'Loading…' }) {
  // Return the view.
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      {/* The spinner. */}
      <ActivityIndicator size="large" color={colors.primary} />
      {/* The message. */}
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

// Shows a friendly "nothing here" message, with an optional button.
export function EmptyState({ icon = 'search-outline', title, message, actionTitle, onAction }) {
  // Return the view.
  return (
    <View style={styles.center}>
      {/* A circle behind the picture. */}
      <View style={styles.iconCircle}>
        {/* The picture. */}
        <Ionicons name={icon} size={36} color={colors.primary} />
      </View>
      {/* The title. */}
      <Text style={styles.title}>{title}</Text>
      {/* An optional explanation. */}
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {/* An optional button. */}
      {actionTitle ? <Button title={actionTitle} onPress={onAction} variant="secondary" style={styles.action} /> : null}
    </View>
  );
}

// Shows a failure message with a Try again button.
export function ErrorView({ message = 'Something went wrong.', onRetry }) {
  // Return the view.
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      {/* A red circle behind the picture. */}
      <View style={[styles.iconCircle, styles.errorCircle]}>
        {/* A warning picture. */}
        <Ionicons name="alert-circle-outline" size={36} color={colors.errorText} />
      </View>
      {/* The title. */}
      <Text style={styles.title}>We could not load this</Text>
      {/* The message. */}
      <Text style={styles.message}>{message}</Text>
      {/* A Try again button, when a retry action is available. */}
      {onRetry ? <Button title="Try again" onPress={onRetry} variant="outline" style={styles.action} /> : null}
    </View>
  );
}

// The views' styles.
const styles = StyleSheet.create({
  // center: centre everything on the screen.
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  // circle: the round pale background of the picture.
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  // errorCircle: the pale red version.
  errorCircle: { backgroundColor: colors.errorTint },
  // title: a centred heading.
  title: { ...typography.heading, color: colors.text, textAlign: 'center' },
  // message: centred grey text.
  message: { ...typography.body, color: colors.muted, textAlign: 'center', marginTop: spacing.sm },
  // action: a full-width button with space above.
  action: { marginTop: spacing.lg, alignSelf: 'stretch' },
});
