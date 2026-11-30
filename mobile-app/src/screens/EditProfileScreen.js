import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import Screen from '../components/Screen';
import TextField from '../components/TextField';
import ChoiceChips from '../components/ChoiceChips';
import Button from '../components/Button';
import Notice from '../components/Notice';
import { useAuth } from '../context/AuthContext';
import { updateProfile } from '../api/authApi';
import { buildProfileChanges, validateProfile } from '../utils/validation';
import { CONTACT_PREFERENCE_LABELS } from '../utils/labels';
import { colors, spacing, typography } from '../theme';

const PREFERENCES = Object.entries(CONTACT_PREFERENCE_LABELS).map(([value, label]) => ({ value, label }));

/** Change your name, phone number and how administrators should contact you. */
export default function EditProfileScreen({ navigation }) {
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState({ fullName: user.fullName || '', phoneNumber: user.phoneNumber || '', contactPreference: user.contactPreference || 'IN_APP' });
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState(null);
  const [saving, setSaving] = useState(false);

  const change = (field) => (value) => {
    setForm((current) => ({ ...current, [field]: value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  async function save() {
    setProblem(null);
    const found = validateProfile(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const changes = buildProfileChanges(user, form);
    if (Object.keys(changes).length === 0) {
      setProblem('Nothing has changed yet.');
      return;
    }
    setSaving(true);
    try {
      updateUser(await updateProfile(changes));
      setSaving(false);
      navigation.goBack();
    } catch (failure) {
      setSaving(false);
      if (failure.details && failure.details.length > 0) {
        const fromServer = {};
        for (const detail of failure.details) if (detail.field) fromServer[detail.field] = detail.message;
        setErrors(fromServer);
      }
      setProblem(failure.message || 'Could not save your details. Please try again.');
    }
  }

  return (
    <Screen scroll edges={['left', 'right']}>
      <Text style={styles.email}>Signed in as {user.email}</Text>
      {problem ? <Notice tone="error" message={problem} /> : null}
      <TextField label="Full name" value={form.fullName} onChangeText={change('fullName')} error={errors.fullName} autoCapitalize="words" autoComplete="name" textContentType="name" />
      <TextField
        label="Phone number (optional)"
        value={form.phoneNumber}
        onChangeText={change('phoneNumber')}
        error={errors.phoneNumber}
        helper="Only administrators can see this. It is never shown to other users."
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
      />
      <ChoiceChips label="How should administrators contact you?" value={form.contactPreference} onChange={change('contactPreference')} options={PREFERENCES} error={errors.contactPreference} />
      <Button title="Save changes" onPress={save} loading={saving} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  email: { ...typography.body, color: colors.muted, marginBottom: spacing.lg },
});
