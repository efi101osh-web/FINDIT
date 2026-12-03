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
// Load the log-in form check.
import { validateLogin } from '../utils/validation';
// Load the colours, sizes and text styles.
import { colors, spacing, typography } from '../theme';

// The log-in screen.
export default function LoginScreen({ navigation }) {
  // Get the sign-in action.
  const { signIn } = useAuth();
  // What has been typed so far.
  const [form, setForm] = useState({ email: '', password: '' });
  // What is wrong with each box.
  const [errors, setErrors] = useState({});
  // A problem message from the server.
  const [problem, setProblem] = useState(null);
  // True while waiting for the server.
  const [loading, setLoading] = useState(false);
  // A handle used to move the cursor to the password box.
  const passwordRef = useRef(null);

  // Make a function that updates one field and clears its error.
  const change = (field) => (value) => {
    // Save the typed value.
    setForm((current) => ({ ...current, [field]: value }));
    // Clear that box's error.
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  // Runs when the person taps Log in.
  async function submit() {
    // Check the form.
    const found = validateLogin(form);
    // Show any errors.
    setErrors(found);
    // Clear any earlier problem.
    setProblem(null);
    // Stop here when something is wrong.
    if (Object.keys(found).length > 0) return;
    // Show the button's spinner.
    setLoading(true);
    // Try to log in.
    try {
      // Send the tidied email and the password.
      await signIn({ email: form.email.trim(), password: form.password });
      // On success the app switches to the main screens by itself.
    } catch (error) {
      // Show why it failed.
      setProblem(error.message || 'Could not log in. Please try again.');
      // Stop the spinner.
      setLoading(false);
    }
  }

  // Return the screen.
  return (
    <Screen scroll edges={['left', 'right']}>
      {/* The heading. */}
      <Text style={styles.heading}>Welcome back</Text>
      {/* A short explanation. */}
      <Text style={styles.lead}>Log in to see and report lost and found items.</Text>
      {/* Show a problem message from the server, if there is one. */}
      {problem ? <Notice tone="error" message={problem} /> : null}
      {/* The email box. */}
      <TextField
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
        // Hide the characters and add a show/hide button.
        secure
        // No automatic capital letters.
        autoCapitalize="none"
        // Let the phone fill in the saved password.
        autoComplete="password"
        // Tell iPhones that this is a password.
        textContentType="password"
        // The keyboard key says Done.
        returnKeyType="done"
        // Log in when Done is pressed.
        onSubmitEditing={submit}
      />
      {/* The Log in button. */}
      <Button title="Log in" onPress={submit} loading={loading} />
      {/* A link to the create-account screen. */}
      <View style={styles.switch}>
        {/* The question text. */}
        <Text style={styles.switchText}>New to FINDIT?</Text>
        {/* A text button that opens the create-account screen. */}
        <Button title="Create an account" variant="text" onPress={() => navigation.navigate('Register')} />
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
