// Load React Native's building blocks: spinner, tappable area, styles and text.
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
// Load the colours, sizes and text styles.
import { colors, MIN_TOUCH, radius, spacing, typography } from '../theme';

// One button style per level of importance.
const VARIANTS = {
  // The main button: purple with white text.
  primary: { background: colors.primary, text: colors.white, border: colors.primary },
  // The softer button: pale purple with purple text.
  secondary: { background: colors.primaryLight, text: colors.primary, border: colors.primaryLight },
  // The outlined button: white with a purple border.
  outline: { background: colors.surface, text: colors.primary, border: colors.primary },
  // The plain text button: no background.
  text: { background: 'transparent', text: colors.primary, border: 'transparent' },
};

// A tappable button that shows a spinner while it is loading.
export default function Button({ title, onPress, variant = 'primary', loading = false, disabled = false, style, accessibilityLabel }) {
  // Pick the look for this kind of button (primary when unknown).
  const look = VARIANTS[variant] || VARIANTS.primary;
  // The button does nothing while it is disabled or loading.
  const inactive = disabled || loading;
  // Return the button.
  return (
    <Pressable
      // Ignore taps while the button is inactive.
      onPress={inactive ? undefined : onPress}
      // Tell the phone that the button is disabled.
      disabled={inactive}
      // Tell screen readers that this is a button.
      accessibilityRole="button"
      // The spoken label: a custom one, or the title.
      accessibilityLabel={accessibilityLabel || title}
      // Tell screen readers whether it is disabled or busy.
      accessibilityState={{ disabled: inactive, busy: loading }}
      // The style, which also depends on whether it is being pressed.
      style={({ pressed }) => [
        // The shared look of every button.
        styles.base,
        // The colours for this kind of button.
        { backgroundColor: look.background, borderColor: look.border },
        // Fade slightly while it is pressed.
        pressed && !inactive && styles.pressed,
        // Fade more when it is disabled.
        disabled && styles.disabled,
        // Any extra style from the screen using it.
        style,
      ]}
    >
      {/* While loading show a spinner; otherwise show the title. */}
      {loading ? (
        // The spinner, in the button's text colour.
        <ActivityIndicator color={look.text} />
      ) : (
        // The button's title.
        <Text style={[typography.button, { color: look.text }]}>{title}</Text>
      )}
    </Pressable>
  );
}

// The button's styles.
const styles = StyleSheet.create({
  // base: the shape, size and centring shared by every button.
  base: {
    minHeight: MIN_TOUCH + 4,
    borderRadius: radius.md,
    borderWidth: 2,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // pressed: slightly see-through while pressed.
  pressed: { opacity: 0.85 },
  // disabled: half see-through.
  disabled: { opacity: 0.5 },
});
