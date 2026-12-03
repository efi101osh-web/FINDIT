// Load React's building blocks.
import { forwardRef, useState } from 'react';
// Load React Native's building blocks.
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
// Load Ionicons, the free set of small pictures that ships with Expo.
import { Ionicons } from '@expo/vector-icons';
// Load the colours, sizes and text styles.
import { colors, MIN_TOUCH, radius, spacing, typography } from '../theme';

/** A labelled text box with an error message underneath and (for passwords) a show/hide button. */
const TextField = forwardRef(function TextField(
  { label, value, onChangeText, error, helper, secure = false, style, inputStyle, ...inputProps },
  ref
) {
  // Whether the password is hidden (only used when secure).
  const [hidden, setHidden] = useState(secure);
  // Return the field.
  return (
    <View style={[styles.wrap, style]}>
      {/* The label. */}
      <Text style={styles.label}>{label}</Text>
      {/* The framed box around the input. */}
      <View style={[styles.box, error ? styles.boxError : null]}>
        {/* The text input. */}
        <TextInput
          // Pass on the reference so that screens can focus the box.
          ref={ref}
          // The current text.
          value={value}
          // Report each change.
          onChangeText={onChangeText}
          // Hide the characters for passwords.
          secureTextEntry={hidden}
          // The colour of the hint text.
          placeholderTextColor={colors.muted}
          // The spoken label.
          accessibilityLabel={label}
          // The style.
          style={[styles.input, inputStyle]}
          // Pass on any extra settings.
          {...inputProps}
        />
        {/* Only password boxes get a show/hide button. */}
        {secure ? (
          // The show/hide button.
          <Pressable
            // Flip between hidden and shown.
            onPress={() => setHidden((current) => !current)}
            // Tell screen readers that this is a button.
            accessibilityRole="button"
            // The spoken label says what it will do.
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            // Make the tap area larger.
            hitSlop={8}
            // The style.
            style={styles.toggle}
          >
            {/* An eye: open when hidden, crossed out when shown. */}
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={22} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {/* Show the error, or else the helper text, or nothing. */}
      {error ? (
        // The error text; screen readers announce it politely.
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : helper ? (
        // The helper text.
        <Text style={styles.helper}>{helper}</Text>
      ) : null}
    </View>
  );
});

// Make the text box available to other files.
export default TextField;

// The field's styles.
const styles = StyleSheet.create({
  // wrap: space below the field.
  wrap: { marginBottom: spacing.lg },
  // label: the heading above the box.
  label: { ...typography.subheading, color: colors.text, marginBottom: spacing.xs },
  // box: the framed row that holds the input.
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.inputBorder, // 3.4:1 against white (documentation/ARCHITECTURE.md section 12)
    borderRadius: radius.md,
    minHeight: MIN_TOUCH + 6,
  },
  // boxError: a thicker red border for errors.
  boxError: { borderColor: colors.error, borderWidth: 2 },
  // input: the typed text fills the box.
  input: { flex: 1, ...typography.body, color: colors.text, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  // toggle: a large enough tap target for the eye button.
  toggle: { minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  // error: small red text.
  error: { ...typography.small, color: colors.errorText, marginTop: spacing.xs },
  // helper: small grey text.
  helper: { ...typography.small, color: colors.muted, marginTop: spacing.xs },
});
