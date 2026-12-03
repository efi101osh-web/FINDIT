// Load React's building blocks.
import { useRef, useState } from 'react';
// Load the pop-up message tool.
import { Alert } from 'react-native';
// Load the screen base.
import Screen from '../components/Screen';
// Load the text box.
import TextField from '../components/TextField';
// Load the button.
import Button from '../components/Button';
// Load the message box.
import Notice from '../components/Notice';
// Load the function that changes the password on the server.
import { changePassword } from '../api/authApi';
// Load the form check.
import { validateChangePassword } from '../utils/validation';

/** Change your password. You must type the current one first. */
export default function ChangePasswordScreen({ navigation }) {
  // What has been typed so far.
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  // What is wrong with each box.
  const [errors, setErrors] = useState({});
  // A problem message from the server.
  const [problem, setProblem] = useState(null);
  // True while waiting for the server.
  const [saving, setSaving] = useState(false);
  // A handle used to move the cursor to the new-password box.
  const newRef = useRef(null);
  // A handle used to move the cursor to the repeat box.
  const confirmRef = useRef(null);

  // Make a function that updates one field and clears its error.
  const change = (field) => (value) => {
    // Save the typed value.
    setForm((current) => ({ ...current, [field]: value }));
    // Clear that box's error.
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  // Runs when the person taps Change password.
  async function save() {
    // Clear any earlier problem.
    setProblem(null);
    // Check the form.
    const found = validateChangePassword(form);
    // Show any errors.
    setErrors(found);
    // Stop here when something is wrong.
    if (Object.keys(found).length > 0) return;
    // Show the button's spinner.
    setSaving(true);
    // Try to change the password.
    try {
      // Send the current and the new password.
      await changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      // Stop the spinner.
      setSaving(false);
      // Tell the person, then go back when they press OK.
      Alert.alert('Password changed', 'Your password has been updated.', [{ text: 'OK', onPress: () => navigation.goBack() }]);
    } catch (failure) {
      // Stop the spinner.
      setSaving(false);
      // The server named specific boxes that are wrong.
      if (failure.details && failure.details.length > 0) {
        // Collect the server's messages, box by box.
        const fromServer = {};
        // Match each message to its box.
        for (const detail of failure.details) if (detail.field) fromServer[detail.field] = detail.message;
        // Show them.
        setErrors(fromServer);
      }
      // Show the overall problem message.
      setProblem(failure.message || 'Could not change the password. Please try again.');
    }
  }

  // Return the screen.
  return (
    <Screen scroll edges={['left', 'right']}>
      {/* Show a problem message from the server, if there is one. */}
      {problem ? <Notice tone="error" message={problem} /> : null}
      {/* The current password box. */}
      <TextField
        // The box's label.
        label="Current password"
        // The current text.
        value={form.currentPassword}
        // Save the text as it is typed.
        onChangeText={change('currentPassword')}
        // Show any error.
        error={errors.currentPassword}
        // Hide the characters and add a show/hide button.
        secure
        // No automatic capital letters.
        autoCapitalize="none"
        // Let the phone fill in the saved password.
        autoComplete="current-password"
        // The keyboard key says Next.
        returnKeyType="next"
        // Move to the new-password box when Next is pressed.
        onSubmitEditing={() => newRef.current?.focus()}
      />
      {/* The new password box. */}
      <TextField
        // The handle used to move the cursor here.
        ref={newRef}
        // The box's label.
        label="New password"
        // The current text.
        value={form.newPassword}
        // Save the text as it is typed.
        onChangeText={change('newPassword')}
        // Show any error.
        error={errors.newPassword}
        // A hint about the password rules.
        helper="At least 8 characters, with a letter and a number."
        // Hide the characters and add a show/hide button.
        secure
        // No automatic capital letters.
        autoCapitalize="none"
        // Tell the phone that this is a new password.
        autoComplete="new-password"
        // The keyboard key says Next.
        returnKeyType="next"
        // Move to the repeat box when Next is pressed.
        onSubmitEditing={() => confirmRef.current?.focus()}
      />
      {/* The repeat-the-new-password box. */}
      <TextField
        // The handle used to move the cursor here.
        ref={confirmRef}
        // The box's label.
        label="Type the new password again"
        // The current text.
        value={form.confirm}
        // Save the text as it is typed.
        onChangeText={change('confirm')}
        // Show any error.
        error={errors.confirm}
        // Hide the characters and add a show/hide button.
        secure
        // No automatic capital letters.
        autoCapitalize="none"
        // Tell the phone that this is a new password.
        autoComplete="new-password"
        // The keyboard key says Done.
        returnKeyType="done"
        // Change the password when Done is pressed.
        onSubmitEditing={save}
      />
      {/* The Change password button. */}
      <Button title="Change password" onPress={save} loading={saving} />
    </Screen>
  );
}
