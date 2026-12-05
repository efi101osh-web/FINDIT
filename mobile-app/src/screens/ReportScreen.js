// Load React's building blocks.
import { useEffect, useState } from 'react';
// Load React Native's building blocks.
import { StyleSheet, Text } from 'react-native';
// Load the screen base.
import Screen from '../components/Screen';
// Load the report form.
import ReportForm from '../components/ReportForm';
// Load the loading and error views.
import { ErrorView, LoadingView } from '../components/StateViews';
// Load the loader for the allowed values.
import { useOptions } from '../hooks/useOptions';
// Load the form state.
import { useReportForm } from '../hooks/useReportForm';
// Load the function that creates a report on the server.
import { createItem } from '../api/itemsApi';
// Load the helpers that build the request and a blank form.
import { buildCreateBody, emptyValues } from '../utils/itemValidation';
// Load the colours, sizes and text styles.
import { colors, spacing, typography } from '../theme';

/** The "Report" tab: a lost or found report. On success it opens the new report. */
export default function ReportScreen({ navigation, route }) {
  // Get the allowed values and their loading state.
  const { options, zones, loading, error, retry } = useOptions();
  // The form's state; it starts as found or lost, depending on the Home button used.
  const form = useReportForm(emptyValues(route && route.params && route.params.reportType === 'FOUND' ? 'FOUND' : 'LOST'));
  // True while the report is being sent.
  const [submitting, setSubmitting] = useState(false);
  // A problem message.
  const [problem, setProblem] = useState(null);

  // The Home buttons ("I lost something" / "I found something") choose the type.
  const requestedType = route && route.params && route.params.reportType;
  // The function that changes one field.
  const { setField } = form;
  // When the Home screen asks for a type, switch the form to it.
  useEffect(() => {
    // Switch the form's type.
    if (requestedType) setField('reportType', requestedType);
  }, [requestedType, setField]);

  // Runs when the person taps Submit report.
  async function submit() {
    // Clear any earlier problem.
    setProblem(null);
    // Check every box.
    const found = form.check(zones);
    // Something is wrong.
    if (Object.keys(found).length > 0) {
      // Ask the person to fix the highlighted boxes.
      setProblem('Please fix the highlighted boxes.');
      // Stop here.
      return;
    }
    // Show the button's spinner.
    setSubmitting(true);
    // Try to send the report.
    try {
      // Send the report to the server.
      const item = await createItem(buildCreateBody(form.values));
      // Empty the form for next time.
      form.reset(emptyValues(form.values.reportType));
      // Stop the spinner.
      setSubmitting(false);
      // Open the new report.
      navigation.navigate('ItemDetails', { id: item.id });
    } catch (failure) {
      // Stop the spinner.
      setSubmitting(false);
      // The server named specific boxes that are wrong.
      if (failure.details && failure.details.length > 0) {
        // Collect the server's messages, box by box.
        const fromServer = {};
        // Match each message to its box.
        for (const detail of failure.details) fromServer[detail.field] = detail.message;
        // Show them on the form.
        form.setErrors(fromServer);
      }
      // Show the overall problem message.
      setProblem(failure.message || 'Could not save the report. Please try again.');
    }
  }

  // While the allowed values load, show a loading view.
  if (loading) return <Screen><LoadingView message="Getting the form ready…" /></Screen>;
  // If they could not load, show an error with a Try again button.
  if (error) return <Screen><ErrorView message={error.message} onRetry={retry} /></Screen>;

  // Show the form.
  return (
    <Screen scroll>
      {/* The heading. */}
      <Text style={styles.heading}>Report an item</Text>
      {/* A short tip. */}
      <Text style={styles.lead}>The more clearly you describe it, the easier it is to recognise.</Text>
      {/* The form, in create mode. */}
      <ReportForm mode="create" values={form.values} errors={form.errors} setField={form.setField} zones={zones} options={options} onSubmit={submit} submitting={submitting} problem={problem} />
    </Screen>
  );
}

// The screen's styles.
const styles = StyleSheet.create({
  // heading: the large title.
  heading: { ...typography.title, color: colors.text },
  // lead: the grey sentence under the title.
  lead: { ...typography.body, color: colors.muted, marginTop: spacing.xs, marginBottom: spacing.lg },
});
