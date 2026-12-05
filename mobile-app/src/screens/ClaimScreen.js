// Load React's building blocks.
import { useState } from 'react';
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
// Load the "nothing to show" view, reused for the "claim sent" message.
import { EmptyState } from '../components/StateViews';
// Load the function that sends a claim to the server.
import { createClaim } from '../api/claimsApi';
// Load the form check and the helper that tidies the form into what the server expects.
import { CLAIM_MIN_LENGTH, EVIDENCE_MAX, EXPLANATION_MAX, claimBody, validateClaim } from '../utils/claimValidation';
// Load the colours, sizes and text styles.
import { colors, radius, spacing, typography } from '../theme';

/** The form for claiming a found item: why it is yours, and a private proof that only administrators read. */
export default function ClaimScreen({ navigation, route }) {
  // The id and the name of the found report being claimed (sent by the report screen).
  const { foundItemId, title } = route.params;
  // What is typed in the two boxes.
  const [form, setForm] = useState({ explanation: '', privateEvidence: '' });
  // What is wrong with each box.
  const [errors, setErrors] = useState({});
  // A problem message from the server or the form.
  const [problem, setProblem] = useState(null);
  // True while waiting for the server.
  const [sending, setSending] = useState(false);
  // True once the claim has been saved on the server.
  const [sent, setSent] = useState(false);

  // Make a function that updates one box and clears its error.
  const change = (field) => (value) => {
    // Save the typed value.
    setForm((current) => ({ ...current, [field]: value }));
    // Clear that box's error.
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  // Runs when the person taps Send claim.
  async function send() {
    // Clear any earlier problem.
    setProblem(null);
    // Check the form on the phone first.
    const found = validateClaim(form);
    // Show any errors.
    setErrors(found);
    // Stop here when something is wrong.
    if (Object.keys(found).length > 0) return;
    // Show the button's spinner.
    setSending(true);
    // Try to send the claim.
    try {
      // Ask the server to save the claim.
      await createClaim(claimBody(foundItemId, form));
      // Show the "claim sent" view.
      setSent(true);
    } catch (failure) {
      // The server named specific boxes that are wrong.
      if (failure.details && failure.details.length > 0) {
        // Collect the server's messages, box by box.
        const fromServer = {};
        // Match each message to its box.
        for (const detail of failure.details) if (detail.field) fromServer[detail.field] = detail.message;
        // Show them.
        setErrors(fromServer);
      }
      // Show the overall problem message (for example "You already have a claim on this item.").
      setProblem(failure.message || 'Could not send your claim. Please try again.');
    }
    // Stop the spinner.
    setSending(false);
  }

  // The claim was saved: tell the person what happens next.
  if (sent) {
    // Return the confirmation.
    return (
      <Screen edges={['left', 'right']}>
        {/* A friendly message with two ways forward. */}
        <EmptyState
          // The picture.
          icon="checkmark-circle-outline"
          // The title.
          title="Claim sent"
          // What happens next.
          message="An administrator will check your proof against the finder's private details. You will see the answer in My claims."
          // The button's label.
          actionTitle="See my claims"
          // Open the claims list in place of this form.
          onAction={() => navigation.replace('MyClaims')}
        />
      </Screen>
    );
  }

  // Return the form.
  return (
    <Screen scroll edges={['left', 'right']}>
      {/* Show which item is being claimed. */}
      <Text style={styles.lead}>You are claiming</Text>
      {/* The item's name. */}
      <Text style={styles.item} accessibilityRole="header">{title}</Text>
      {/* Explain who can read the proof. */}
      <View style={styles.privacy}>
        {/* The box's title. */}
        <Text style={styles.privacyTitle}>Only administrators can read your answers</Text>
        {/* The explanation. */}
        <Text style={styles.privacyBody}>The person who found it never sees them. Describe things only the real owner would know.</Text>
      </View>
      {/* Show a problem message, if there is one. */}
      {problem ? <Notice tone="error" message={problem} /> : null}
      {/* The explanation box. */}
      <TextField
        // The box's label.
        label="Why is this yours?"
        // The current text.
        value={form.explanation}
        // Save the text as it is typed.
        onChangeText={change('explanation')}
        // Show any error.
        error={errors.explanation}
        // A hint below the box.
        helper={`When and where you lost it, and what it looks like. At least ${CLAIM_MIN_LENGTH} characters, at most ${EXPLANATION_MAX}.`}
        // Allow several lines.
        multiline
        // Show four lines.
        numberOfLines={4}
        // Start the text at the top.
        textAlignVertical="top"
        // Give the box extra height.
        inputStyle={styles.multiline}
      />
      {/* The private proof box. */}
      <TextField
        // The box's label.
        label="Private proof"
        // The current text.
        value={form.privateEvidence}
        // Save the text as it is typed.
        onChangeText={change('privateEvidence')}
        // Show any error.
        error={errors.privateEvidence}
        // A hint below the box.
        helper={`A mark, a serial number, the contents, a lock-screen picture. At least ${CLAIM_MIN_LENGTH} characters, at most ${EVIDENCE_MAX}.`}
        // Allow several lines.
        multiline
        // Show four lines.
        numberOfLines={4}
        // Start the text at the top.
        textAlignVertical="top"
        // Give the box extra height.
        inputStyle={styles.multiline}
      />
      {/* The Send claim button. */}
      <Button title="Send claim" onPress={send} loading={sending} />
    </Screen>
  );
}

// The screen's styles.
const styles = StyleSheet.create({
  // lead: the small grey words above the item's name.
  lead: { ...typography.small, color: colors.muted },
  // item: the item's name.
  item: { ...typography.title, color: colors.text, marginBottom: spacing.lg },
  // privacy: the framed box that explains who can read the answers.
  privacy: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.primary, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.lg },
  // privacyTitle: the privacy box's title.
  privacyTitle: { ...typography.subheading, color: colors.primary, marginBottom: spacing.xs },
  // privacyBody: the privacy box's text.
  privacyBody: { ...typography.body, color: colors.text },
  // multiline: extra height for the long-text boxes.
  multiline: { minHeight: 110, paddingTop: spacing.sm },
});
