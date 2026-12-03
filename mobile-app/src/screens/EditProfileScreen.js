// Load React's building blocks.
import { useState } from 'react';
// Load React Native's building blocks.
import { StyleSheet, Text } from 'react-native';
// Load the screen base.
import Screen from '../components/Screen';
// Load the text box.
import TextField from '../components/TextField';
// Load the row of pills.
import ChoiceChips from '../components/ChoiceChips';
// Load the button.
import Button from '../components/Button';
// Load the message box.
import Notice from '../components/Notice';
// Load the login state.
import { useAuth } from '../context/AuthContext';
// Load the function that saves the profile on the server.
import { updateProfile } from '../api/authApi';
// Load the form check and the helper that finds what changed.
import { buildProfileChanges, validateProfile } from '../utils/validation';
// Load the names of the contact choices.
import { CONTACT_PREFERENCE_LABELS } from '../utils/labels';
// Load the colours, sizes and text styles.
import { colors, spacing, typography } from '../theme';

// The contact choices as pill options.
const PREFERENCES = Object.entries(CONTACT_PREFERENCE_LABELS).map(([value, label]) => ({ value, label }));

/** Change your name, phone number and how administrators should contact you. */
export default function EditProfileScreen({ navigation }) {
  // Get the logged-in user and the function that refreshes it.
  const { user, updateUser } = useAuth();
  // Start the form with the saved details.
  const [form, setForm] = useState({ fullName: user.fullName || '', phoneNumber: user.phoneNumber || '', contactPreference: user.contactPreference || 'IN_APP' });
  // What is wrong with each box.
  const [errors, setErrors] = useState({});
  // A problem message.
  const [problem, setProblem] = useState(null);
  // True while waiting for the server.
  const [saving, setSaving] = useState(false);

  // Make a function that updates one field and clears its error.
  const change = (field) => (value) => {
    // Save the typed value.
    setForm((current) => ({ ...current, [field]: value }));
    // Clear that box's error.
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  // Runs when the person taps Save changes.
  async function save() {
    // Clear any earlier problem.
    setProblem(null);
    // Check the form.
    const found = validateProfile(form);
    // Show any errors.
    setErrors(found);
    // Stop here when something is wrong.
    if (Object.keys(found).length > 0) return;
    // Work out only what changed.
    const changes = buildProfileChanges(user, form);
    // Nothing changed.
    if (Object.keys(changes).length === 0) {
      // Say so.
      setProblem('Nothing has changed yet.');
      // Stop here.
      return;
    }
    // Show the button's spinner.
    setSaving(true);
    // Try to save the changes.
    try {
      // Send the changes, then show the new details everywhere.
      updateUser(await updateProfile(changes));
      // Stop the spinner.
      setSaving(false);
      // Go back to the profile.
      navigation.goBack();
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
      setProblem(failure.message || 'Could not save your details. Please try again.');
    }
  }

  // Return the screen.
  return (
    <Screen scroll edges={['left', 'right']}>
      {/* Show which account is being edited. */}
      <Text style={styles.email}>Signed in as {user.email}</Text>
      {/* Show a problem message, if there is one. */}
      {problem ? <Notice tone="error" message={problem} /> : null}
      {/* The full name box. */}
      <TextField label="Full name" value={form.fullName} onChangeText={change('fullName')} error={errors.fullName} autoCapitalize="words" autoComplete="name" textContentType="name" />
      {/* The phone number box. */}
      <TextField
        // The box's label.
        label="Phone number (optional)"
        // The current text.
        value={form.phoneNumber}
        // Save the text as it is typed.
        onChangeText={change('phoneNumber')}
        // Show any error.
        error={errors.phoneNumber}
        // A hint about who can see the number.
        helper="Only administrators can see this. It is never shown to other users."
        // Show a phone keypad.
        keyboardType="phone-pad"
        // Let the phone suggest a saved number.
        autoComplete="tel"
        // Tell iPhones that this is a phone number.
        textContentType="telephoneNumber"
      />
      {/* The contact preference choice. */}
      <ChoiceChips label="How should administrators contact you?" value={form.contactPreference} onChange={change('contactPreference')} options={PREFERENCES} error={errors.contactPreference} />
      {/* The Save changes button. */}
      <Button title="Save changes" onPress={save} loading={saving} />
    </Screen>
  );
}

// The screen's styles.
const styles = StyleSheet.create({
  // email: grey text that shows which account this is.
  email: { ...typography.body, color: colors.muted, marginBottom: spacing.lg },
});
