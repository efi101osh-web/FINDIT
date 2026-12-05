// Load React Native's building blocks.
import { StyleSheet, Text, View } from 'react-native';
// Load Ionicons, the free set of small pictures that ships with Expo.
import { Ionicons } from '@expo/vector-icons';
// Load the screen base.
import Screen from '../components/Screen';
// Load the logo.
import Logo from '../components/Logo';
// Load the button.
import Button from '../components/Button';
// Load the colours, sizes and text styles.
import { colors, spacing, typography } from '../theme';

// The three selling points shown under the logo.
const POINTS = [
  // Point one: report what you lost or found.
  { icon: 'hand-left-outline', text: 'Report what you lost or found on campus' },
  // Point two: search what others have reported (matching and claims are not built yet, so they are not promised).
  { icon: 'search-outline', text: 'Search what others have lost and found' },
  // Point three: private details stay private.
  { icon: 'shield-checkmark-outline', text: 'Private details stay private: only you and administrators see them' },
];

// The first screen a signed-out person sees.
export default function WelcomeScreen({ navigation }) {
  // Return the screen.
  return (
    <Screen scroll>
      {/* The logo area at the top. */}
      <View style={styles.top}>
        {/* The FINDIT logo. */}
        <Logo />
      </View>
      {/* The list of points. */}
      <View style={styles.points}>
        {/* Make one row for each point. */}
        {POINTS.map((point) => (
          // One point: a circle with a picture, then the text.
          <View key={point.icon} style={styles.point}>
            {/* The circle behind the picture. */}
            <View style={styles.pointIcon}>
              {/* The picture for this point. */}
              <Ionicons name={point.icon} size={22} color={colors.primary} />
            </View>
            {/* The point's text. */}
            <Text style={styles.pointText}>{point.text}</Text>
          </View>
        ))}
      </View>
      {/* The two buttons. */}
      <View style={styles.actions}>
        {/* Go to the create-account screen. */}
        <Button title="Create an account" onPress={() => navigation.navigate('Register')} />
        {/* Go to the log-in screen. */}
        <Button title="Log in" variant="outline" onPress={() => navigation.navigate('Login')} style={styles.second} />
      </View>
    </Screen>
  );
}

// The screen's styles.
const styles = StyleSheet.create({
  // top: the logo area, centred.
  top: { alignItems: 'center', marginTop: spacing.xxl, marginBottom: spacing.xxl },
  // points: the list of points, with gaps.
  points: { gap: spacing.lg, marginBottom: spacing.xxl },
  // point: a picture and text on one line.
  point: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  // pointIcon: the round pale circle behind each picture.
  pointIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  // pointText: the text fills the rest of the row.
  pointText: { ...typography.body, color: colors.text, flex: 1 },
  // actions: the buttons sit at the bottom.
  actions: { marginTop: 'auto', paddingBottom: spacing.lg },
  // second: space above the second button.
  second: { marginTop: spacing.md },
});
