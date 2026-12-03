// FINDIT's colours. These are the design tokens from documentation/ARCHITECTURE.md section 12,
// shared with the admin dashboard so both look like one product.
//
// Accessibility notes (measured, and locked by tests/contrast.test.js):
//   * `warning` is a FILL only. Never use it as text colour on white (2.55:1).
//   * On `primaryLight` backgrounds use `text`, not `muted` (4.42:1 is too low for small text).

// The colour palette, frozen so no code can change it by accident.
export const colors = Object.freeze({
  // Brand purples: the main one, a second one and a pale tint.
  primary: '#51258A',
  secondary: '#7652A8',
  primaryLight: '#F1EBF8',
  // Page background and card surface.
  background: '#FAF9FC',
  surface: '#FFFFFF',
  // Normal text and softer grey text.
  text: '#24212A',
  muted: '#706B78',
  // Signal colours: success (green), warning (amber, fill only) and error (red).
  success: '#258653',
  warning: '#D89527',
  error: '#C74747',

  // added for accessibility (documentation/ARCHITECTURE.md section 12)
  inputBorder: '#8F899A',
  successTint: '#E4F3EB',
  successText: '#1F6F45',
  errorTint: '#FBEAEA',
  errorText: '#B03B3B',
  warningTint: '#FBF0DA',
  neutralTint: '#ECEAF0',

  // Plain white.
  white: '#FFFFFF',
});
