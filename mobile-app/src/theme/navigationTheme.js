// Load the library's standard theme to build on.
import { DefaultTheme } from '@react-navigation/native';
// Load FINDIT's colours.
import { colors } from './colors';

// Tells React Navigation to use FINDIT's colours (keeps the library's own font settings).
export const navigationTheme = {
  // Start from the library's standard theme.
  ...DefaultTheme,
  // Replace its colours.
  colors: {
    // Start from the standard colours.
    ...DefaultTheme.colors,
    // The main accent colour.
    primary: colors.primary,
    // The screen background.
    background: colors.background,
    // The colour of bars and headers.
    card: colors.surface,
    // The text colour.
    text: colors.text,
    // The colour of divider lines.
    border: colors.neutralTint,
    // The colour of notification badges.
    notification: colors.error,
  },
};
