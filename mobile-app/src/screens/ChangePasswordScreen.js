import { useRef, useState } from 'react';
import { Alert } from 'react-native';
import Screen from '../components/Screen';
import TextField from '../components/TextField';
import Button from '../components/Button';
import Notice from '../components/Notice';
import { changePassword } from '../api/authApi';
import { validateChangePassword } from '../utils/validation';

/** Change your password. You must type the current one first. */
export default function ChangePasswordScreen({ navigation }) {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState(null);
  const [saving, setSaving] = useState(false);
  const newRef = useRef(null);
  const confirmRef = useRef(null);

  const change = (field) => (value) => {
    setForm((current) => ({ ...current, [field]: value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  async function save() {
    setProblem(null);
    const found = validateChangePassword(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      await changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      setSaving(false);
      Alert.alert('Password changed', 'Your password has been updated.', [{ text: 'OK', onPress: () => navigation.goBack() }]);
    } catch (failure) {
      setSaving(false);
      if (failure.details && failure.details.length > 0) {
        const fromServer = {};
        for (const detail of failure.details) if (detail.field) fromServer[detail.field] = detail.message;
        setErrors(fromServer);
      }
      setProblem(failure.message || 'Could not change the password. Please try again.');
    }
  }

  return (
    <Screen scroll edges={['left', 'right']}>
      {problem ? <Notice tone="error" message={problem} /> : null}
      <TextField
        label="Current password"
        value={form.currentPassword}
        onChangeText={change('currentPassword')}
        error={errors.currentPassword}
        secure
        autoCapitalize="none"
        autoComplete="current-password"
        returnKeyType="next"
        onSubmitEditing={() => newRef.current?.focus()}
      />
      <TextField
        ref={newRef}
        label="New password"
        value={form.newPassword}
        onChangeText={change('newPassword')}
        error={errors.newPassword}
        helper="At least 8 characters, with a letter and a number."
        secure
        autoCapitalize="none"
        autoComplete="new-password"
        returnKeyType="next"
        onSubmitEditing={() => confirmRef.current?.focus()}
      />
      <TextField
        ref={confirmRef}
        label="Type the new password again"
        value={form.confirm}
        onChangeText={change('confirm')}
        error={errors.confirm}
        secure
        autoCapitalize="none"
        autoComplete="new-password"
        returnKeyType="done"
        onSubmitEditing={save}
      />
      <Button title="Change password" onPress={save} loading={saving} />
    </Screen>
  );
}
