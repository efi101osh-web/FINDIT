// Load React Native's building blocks.
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
// Load the safe-area view, which keeps content clear of notches.
import { SafeAreaView } from 'react-native-safe-area-context';
// Load the colours and spacing.
import { colors, spacing } from '../theme';

/**
 * The base of every screen: keeps content out of the status bar and the phone's notch, sets the
 * background, and (when `scroll` is on) scrolls and keeps the keyboard from hiding the fields.
 */
export default function Screen({ children, scroll = false, edges = ['top', 'left', 'right'], style, contentStyle }) {
  // The content: a scrolling area when asked, otherwise a plain box.
  const body = scroll ? (
    // A scrolling area.
    <ScrollView
      // Padding around the content.
      contentContainerStyle={[styles.content, contentStyle]}
      // Keep taps working while the keyboard is open.
      keyboardShouldPersistTaps="handled"
      // Hide the scroll bar.
      showsVerticalScrollIndicator={false}
    >
      {/* The screen's own content. */}
      {children}
    </ScrollView>
  ) : (
    // A non-scrolling box that fills the screen.
    <View style={[styles.content, styles.fill, contentStyle]}>{children}</View>
  );

  // Return the finished screen.
  return (
    <SafeAreaView style={[styles.safe, style]} edges={edges}>
      {/* Lift the content above the keyboard on iPhones. */}
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* The content built above. */}
        {body}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// The screen's styles.
const styles = StyleSheet.create({
  // safe: fills the screen with the background colour.
  safe: { flex: 1, backgroundColor: colors.background },
  // fill: takes all the space available.
  fill: { flex: 1 },
  // content: padding around the content.
  content: { padding: spacing.lg, flexGrow: 1 },
});
