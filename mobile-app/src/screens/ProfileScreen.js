import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Screen from '../components/Screen';
import Button from '../components/Button';
import Notice from '../components/Notice';
import { useAuth } from '../context/AuthContext';
import { apiBaseUrl } from '../api/client';
import { isTunnelHost } from '../api/config';
import { checkConnection } from '../api/systemApi';
import { CONTACT_PREFERENCE_LABELS, labelFor } from '../utils/labels';
import { colors, radius, spacing, typography } from '../theme';
import { expo } from '../../app.json';

function Row({ label, value }) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.cardLabel}>{label}</Text>
      <Text style={styles.cardValue}>{value}</Text>
    </View>
  );
}

export default function ProfileScreen({ navigation }) {
  const { user, signOut } = useAuth();
  const name = (user && user.fullName) || 'Your account';
  // idle | checking | { ok, message }
  const [check, setCheck] = useState({ phase: 'idle', message: null });

  async function runCheck() {
    setCheck({ phase: 'checking', message: null });
    try {
      const health = await checkConnection();
      if (health.database === 'connected') setCheck({ phase: 'ok', message: 'Connected. The server is running and its database is connected.' });
      else setCheck({ phase: 'problem', message: 'The server answered, but its database is not connected. Check the server window on the computer.' });
    } catch (failure) {
      setCheck({ phase: 'problem', message: failure.message });
    }
  }

  return (
    <Screen scroll>
      <View style={styles.header}>
        <View style={styles.avatar} accessible={false}>
          <Text style={styles.initial}>{name.trim().charAt(0).toUpperCase()}</Text>
        </View>
        <Text style={styles.name}>{name}</Text>
        {user && user.email ? <Text style={styles.email}>{user.email}</Text> : null}
      </View>

      <View style={styles.card}>
        <Row label="Phone number" value={(user && user.phoneNumber) || 'Not added'} />
        <Row label="Administrators contact you by" value={labelFor(CONTACT_PREFERENCE_LABELS, user && user.contactPreference)} />
      </View>
      <Button title="Edit profile" variant="secondary" onPress={() => navigation.navigate('EditProfile')} style={styles.action} />
      <Button title="Change password" variant="secondary" onPress={() => navigation.navigate('ChangePassword')} style={styles.action} />

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Connection</Text>
        <Row label="Server" value={apiBaseUrl()} />
        {isTunnelHost() ? <Notice message="Expo is running through a tunnel, so the server address cannot be worked out. Set EXPO_PUBLIC_API_URL (see the setup guide)." /> : null}
        {check.phase === 'ok' ? <Notice message={check.message} /> : null}
        {check.phase === 'problem' ? <Notice tone="error" message={check.message} /> : null}
        <Button title="Check connection" variant="outline" onPress={runCheck} loading={check.phase === 'checking'} />
      </View>

      <View style={styles.card}>
        <Row label="App version" value={expo.version} />
      </View>
      <Button title="Log out" variant="outline" onPress={signOut} style={styles.logout} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', marginTop: spacing.xl, marginBottom: spacing.xl },
  avatar: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  initial: { ...typography.display, color: colors.white },
  name: { ...typography.title, color: colors.text },
  email: { ...typography.body, color: colors.muted, marginTop: spacing.xs },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.neutralTint, marginBottom: spacing.lg, gap: spacing.md },
  row: { gap: 2 },
  sectionTitle: { ...typography.heading, color: colors.text },
  cardLabel: { ...typography.small, color: colors.muted },
  cardValue: { ...typography.subheading, color: colors.text },
  action: { marginBottom: spacing.md },
  logout: { marginTop: spacing.sm },
});
