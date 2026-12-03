// Load React Native's building blocks.
import { StyleSheet, Text, View } from 'react-native';
// Load Ionicons, the free set of small pictures that ships with Expo.
import { Ionicons } from '@expo/vector-icons';
// Load the colours, sizes and text styles.
import { colors, radius, spacing, typography } from '../theme';

/** The FINDIT mark: a magnifier on a purple tile, the name, and the tagline. */
export default function Logo({ compact = false }) {
  // The tile size: small or large.
  const size = compact ? 48 : 88;
  // Return the logo.
  return (
    <View style={styles.wrap} accessible accessibilityRole="header" accessibilityLabel="FINDIT. Find. Report. Reclaim.">
      {/* The purple tile. */}
      <View style={[styles.tile, { width: size, height: size, borderRadius: size * 0.28 }]}>
        {/* The magnifier picture. */}
        <Ionicons name="search" size={size * 0.5} color={colors.white} />
      </View>
      {/* The word FINDIT, sized by the logo size. */}
      <Text style={[compact ? typography.title : typography.display, styles.name]}>FINDIT</Text>
      {/* The tagline, shown only in the large version. */}
      {!compact ? <Text style={styles.tagline}>Find. Report. Reclaim.</Text> : null}
    </View>
  );
}

// The logo's styles.
const styles = StyleSheet.create({
  // wrap: centre everything.
  wrap: { alignItems: 'center' },
  // tile: a purple square with the magnifier in the middle.
  tile: { backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  // name: purple text with wide letter spacing.
  name: { color: colors.primary, letterSpacing: 2 },
  // tagline: grey text under the name.
  tagline: { ...typography.subheading, color: colors.muted, marginTop: spacing.xs, borderRadius: radius.sm },
});
