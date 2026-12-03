// Load React's building blocks.
import { useRef, useState } from 'react';
// Load React Native's building blocks.
import { StyleSheet, Text, View } from 'react-native';
// Load the screen base.
import Screen from '../components/Screen';
// Load the text box.
import TextField from '../components/TextField';
// Load the button.
import Button from '../components/Button';
// Load the message box.
import Notice from '../components/Notice';
// Load the login state.
import { useAuth } from '../context/AuthContext';
// Load the sign-up form check.
import { validateRegister } from '../utils/validation';
// Load the colours, sizes and text styles.
import { colors, spacing, typography } from '../theme';

// The create-account screen.
export default function RegisterScreen({ navigation }) {
  // Get the sign-up action.
  const { signUp } = useAuth();
  // What has been typed so far.
  const [form, setForm] = useState({ fullName: '', email: '', password: '' });
  // What is wrong with each box.
  const [errors, setErrors] = useState({});
  // A problem message from the server.
  const [problem, setProblem] = useState(null);
  // True while waiting for the server.
  const [loading, setLoading] = useState(false);
  // A handle used to move the cursor to the email box.
  const emailRef = useRef(null);
  // A handle used to move the cursor to the password box.
  const passwordRef = useRef(null);

  // Make a function that updates one field and clears its error.
  const change = (field) => (value) => {
    // Save the typed value.
    setForm((current) => ({ ...current, [field]: value }));
    // Clear that box's error.
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  // Runs when the person taps Create account.
  async function submit() {
    // Check the form.
    const found = validateRegister(form);
    // Show any errors.
    setErrors(found);
    // Clear any earlier problem.
    setProblem(null);
    // Stop here when something is wrong.
    if (Object.keys(found).length > 0) return;
    // Show the button's spinner.
    setLoading(true);
    // Try to create the account.
    try {
      // Send the tidied details; the app then signs in by itself.
      await signUp({ fullName: form.fullName.trim(), email: form.email.trim(), password: form.password });
    } catch (error) {
      // Show why it failed.
      setProblem(error.message || 'Could not create the account. Please try again.');
      // Stop the spinner.
      setLoading(false);
    }
  }

  // Return the screen.
  return (
    <Screen scroll edges={['left', 'right']}>
      {/* The heading. */}
      <Text style={styles.heading}>Create your account</Text>
      {/* A short explanation. */}
      <Text style={styles.lead}>It takes a minute. Everyone who signs up is a regular user.</Text>
      {/* Show a problem message from the server, if there is one. */}
      {problem ? <Notice tone="error" message={problem} /> : null}
      {/* The full name box. */}
      <TextField
        // The box's label.
        label="Full name"
        // The current text.
        value={form.fullName}
        // Save the text as it is typed.
        onChangeText={change('fullName')}
        // Show any error.
        error={errors.fullName}
        // Capitalise each word.
        autoCapitalize="words"
        // Let the phone suggest the saved name.
        autoComplete="name"
        // Tell iPhones that this is a name.
        textContentType="name"
        // The keyboard key says Next.
        returnKeyType="next"
        // Move to the email box when Next is pressed.
        onSubmitEditing={() => emailRef.current?.focus()}
      />
      {/* The email box. */}
      <TextField
        // The handle used to move the cursor here.
        ref={emailRef}
        // The box's label.
        label="Email"
        // The current text.
        value={form.email}
        // Save the text as it is typed.
        onChangeText={change('email')}
        // Show any error.
        error={errors.email}
        // Show an email keyboard.
        keyboardType="email-address"
        // No automatic capital letters.
        autoCapitalize="none"
        // No auto-correct.
        autoCorrect={false}
        // Let the phone suggest saved emails.
        autoComplete="email"
        // Tell iPhones that this is an email.
        textContentType="emailAddress"
        // The keyboard key says Next.
        returnKeyType="next"
        // Move to the password box when Next is pressed.
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      {/* The password box. */}
      <TextField
        // The handle used to move the cursor here.
        ref={passwordRef}
        // The box's label.
        label="Password"
        // The current text.
        value={form.password}
        // Save the text as it is typed.
        onChangeText={change('password')}
        // Show any error.
        error={errors.password}
        // A hint about the password rules.
        helper="At least 8 characters, with a letter and a number."
        // Hide the characters and add a show/hide button.
        secure
        // No automatic capital letters.
        autoCapitalize="none"
        // Tell the phone that this is a new password.
        autoComplete="new-password"
        // Tell iPhones that this is a new password.
        textContentType="newPassword"
        // The keyboard key says Done.
        returnKeyType="done"
        // Create the account when Done is pressed.
        onSubmitEditing={submit}
      />
      {/* The Create account button. */}
      <Button title="Create account" onPress={submit} loading={loading} />
      {/* A link to the log-in screen. */}
      <View style={styles.switch}>
        {/* The question text. */}
        <Text style={styles.switchText}>Already have an account?</Text>
        {/* A text button that opens the log-in screen. */}
        <Button title="Log in" variant="text" onPress={() => navigation.navigate('Login')} />
      </View>
    </Screen>
  );
}

// The screen's styles.
const styles = StyleSheet.create({
  // heading: the large title.
  heading: { ...typography.title, color: colors.text, marginTop: spacing.sm },
  // lead: the grey sentence under the title.
  lead: { ...typography.body, color: colors.muted, marginTop: spacing.xs, marginBottom: spacing.xl },
  // switch: the question and the link side by side.
  switch: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: spacing.lg },
  // switchText: the grey question text.
  switchText: { ...typography.body, color: colors.muted },
});
