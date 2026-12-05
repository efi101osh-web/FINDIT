// Load React's building blocks.
import { useState } from 'react';
// Load React Native's building blocks.
import { StyleSheet, Text, View } from 'react-native';
// Load the screen base.
import Screen from '../components/Screen';
// Load the button.
import Button from '../components/Button';
// Load the message box.
import Notice from '../components/Notice';
// Load the login state.
import { useAuth } from '../context/AuthContext';
// Load the function that tells which server address the app uses.
import { apiBaseUrl } from '../api/client';
// Load the check that tells whether Expo is using a tunnel.
import { isTunnelHost } from '../api/config';
// Load the function that asks the server whether it is alive.
import { checkConnection } from '../api/systemApi';
// Load the plain-English names.
import { CONTACT_PREFERENCE_LABELS, labelFor } from '../utils/labels';
// Load the colours, sizes and text styles.
import { colors, radius, spacing, typography } from '../theme';
// Load the app's settings file, to show the version.
import { expo } from '../../app.json';

// One label-and-value row on the profile.
function Row({ label, value }) {
  // Return the row.
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
      {/* The label. */}
      <Text style={styles.cardLabel}>{label}</Text>
      {/* The value. */}
      <Text style={styles.cardValue}>{value}</Text>
    </View>
  );
}

// The profile screen: your details, the connection check and log out.
export default function ProfileScreen({ navigation }) {
  // Get the logged-in user and the log-out action.
  const { user, signOut } = useAuth();
  // The name to show, or a fallback.
  const name = (user && user.fullName) || 'Your account';
  // idle | checking | { ok, message }
  const [check, setCheck] = useState({ phase: 'idle', message: null });

  // Ask the server whether it is alive and its database is connected.
  async function runCheck() {
    // Show that we are checking.
    setCheck({ phase: 'checking', message: null });
    // Try to ask the server.
    try {
      // Ask the server.
      const health = await checkConnection();
      // Report whether the database is connected.
      if (health.database === 'connected') setCheck({ phase: 'ok', message: 'Connected. The server is running and its database is connected.' });
      else setCheck({ phase: 'problem', message: 'The server answered, but its database is not connected. Check the server window on the computer.' });
    } catch (failure) {
      // The server could not be reached: show why.
      setCheck({ phase: 'problem', message: failure.message });
    }
  }

  // Return the screen.
  return (
    <Screen scroll>
      {/* The top: initial, name and email. */}
      <View style={styles.header}>
        {/* A round avatar. */}
        <View style={styles.avatar} accessible={false}>
          {/* The first letter of the name. */}
          <Text style={styles.initial}>{name.trim().charAt(0).toUpperCase()}</Text>
        </View>
        {/* The name. */}
        <Text style={styles.name}>{name}</Text>
        {/* The email, when it is known. */}
        {user && user.email ? <Text style={styles.email}>{user.email}</Text> : null}
      </View>

      {/* A card with the phone number and the contact choice. */}
      <View style={styles.card}>
        {/* The phone number. */}
        <Row label="Phone number" value={(user && user.phoneNumber) || 'Not added'} />
        {/* How administrators contact the person. */}
        <Row label="Administrators contact you by" value={labelFor(CONTACT_PREFERENCE_LABELS, user && user.contactPreference)} />
      </View>
      {/* Open the list of my claims. */}
      <Button title="My claims" variant="secondary" onPress={() => navigation.navigate('MyClaims')} style={styles.action} />
      {/* Open the edit-profile screen. */}
      <Button title="Edit profile" variant="secondary" onPress={() => navigation.navigate('EditProfile')} style={styles.action} />
      {/* Open the change-password screen. */}
      <Button title="Change password" variant="secondary" onPress={() => navigation.navigate('ChangePassword')} style={styles.action} />

      {/* A card for the connection check. */}
      <View style={styles.card}>
        {/* The card's title. */}
        <Text style={styles.sectionTitle}>Connection</Text>
        {/* The server address the app is using. */}
        <Row label="Server" value={apiBaseUrl()} />
        {/* Warn when Expo runs through a tunnel. */}
        {isTunnelHost() ? <Notice message="Expo is running through a tunnel, so the server address cannot be worked out. Set EXPO_PUBLIC_API_URL (see the setup guide)." /> : null}
        {/* Show the success message after a check. */}
        {check.phase === 'ok' ? <Notice message={check.message} /> : null}
        {/* Show the problem message after a failed check. */}
        {check.phase === 'problem' ? <Notice tone="error" message={check.message} /> : null}
        {/* The check button; it shows a spinner while checking. */}
        <Button title="Check connection" variant="outline" onPress={runCheck} loading={check.phase === 'checking'} />
      </View>

      {/* A card with the app version. */}
      <View style={styles.card}>
        {/* The version number from the app's settings. */}
        <Row label="App version" value={expo.version} />
      </View>
      {/* The log-out button. */}
      <Button title="Log out" variant="outline" onPress={signOut} style={styles.logout} />
    </Screen>
  );
}

// The screen's styles.
const styles = StyleSheet.create({
  // header: the avatar, name and email, centred.
  header: { alignItems: 'center', marginTop: spacing.xl, marginBottom: spacing.xl },
  // avatar: the round purple circle.
  avatar: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  // initial: the big white letter.
  initial: { ...typography.display, color: colors.white },
  // name: the person's name.
  name: { ...typography.title, color: colors.text },
  // email: grey text.
  email: { ...typography.body, color: colors.muted, marginTop: spacing.xs },
  // card: a framed white card.
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.neutralTint, marginBottom: spacing.lg, gap: spacing.md },
  // row: a label above its value.
  row: { gap: 2 },
  // sectionTitle: a card heading.
  sectionTitle: { ...typography.heading, color: colors.text },
  // cardLabel: a small grey label.
  cardLabel: { ...typography.small, color: colors.muted },
  // cardValue: the value text.
  cardValue: { ...typography.subheading, color: colors.text },
  // action: space below a button.
  action: { marginBottom: spacing.md },
  // logout: space above the log-out button.
  logout: { marginTop: spacing.sm },
});
