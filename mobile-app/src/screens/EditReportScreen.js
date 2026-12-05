// Load React's building blocks.
import { useCallback, useEffect, useState } from 'react';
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
// Load the functions that get and update a report.
import { getItem, updateItem } from '../api/itemsApi';
// Load the form helpers.
import { buildUpdateBody, valuesFromItem } from '../utils/itemValidation';

/** Edit one of your own reports. Only the boxes you changed are sent. */
export default function EditReportScreen({ navigation, route }) {
  // The id of the report being edited.
  const { id } = route.params;
  // Get the allowed values and whether they are loading.
  const { options, zones, loading: optionsLoading, error: optionsError, retry: retryOptions } = useOptions();
  // The form's state.
  const form = useReportForm();
  // The saved report, once loaded.
  const [item, setItem] = useState(null);
  // Where we are: loading, ready or error.
  const [phase, setPhase] = useState('loading');
  // The message to show when loading failed.
  const [message, setMessage] = useState(null);
  // True while saving.
  const [submitting, setSubmitting] = useState(false);
  // A problem message from saving.
  const [problem, setProblem] = useState(null);
  // The function that fills the form.
  const { reset } = form;

  // Load the report from the server.
  const load = useCallback(async () => {
    // Show the loading view.
    setPhase('loading');
    // Try to load it.
    try {
      // Fetch the report.
      const loaded = await getItem(id);
      // Remember it.
      setItem(loaded);
      // Fill the form with it.
      reset(valuesFromItem(loaded));
      // Show the form.
      setPhase('ready');
    } catch (failure) {
      // Remember why it failed.
      setMessage(failure.message || 'Please check your connection.');
      // Show the error view.
      setPhase('error');
    }
  }, [id, reset]);

  // Load the report when the screen opens.
  useEffect(() => {
    // Start loading.
    load();
  }, [load]);

  // Runs when the person taps Save.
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
    // Work out only what changed.
    const changes = buildUpdateBody(item, form.values);
    // Nothing changed.
    if (Object.keys(changes).length === 0) {
      // Say so.
      setProblem('Nothing has changed yet.');
      // Stop here.
      return;
    }
    // Show the button's spinner.
    setSubmitting(true);
    // Try to save.
    try {
      // Send the changes.
      await updateItem(id, changes);
      // Stop the spinner.
      setSubmitting(false);
      // Go back.
      navigation.goBack();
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
      setProblem(failure.message || 'Could not save the changes. Please try again.');
    }
  }

  // While loading, show a loading view.
  if (phase === 'loading' || optionsLoading) return <Screen edges={['left', 'right']}><LoadingView message="Loading your report…" /></Screen>;
  // After a failure, show an error view with a Try again button.
  if (phase === 'error' || optionsError) return <Screen edges={['left', 'right']}><ErrorView message={message || (optionsError && optionsError.message)} onRetry={() => {
    // Ask for the places list again when that was what failed.
    if (optionsError) retryOptions();
    // Load the report again when that was what failed.
    if (phase === 'error') load();
  }} /></Screen>;

  // Show the form.
  return (
    <Screen scroll edges={['left', 'right']}>
      {/* The form, in edit mode. */}
      <ReportForm mode="edit" values={form.values} errors={form.errors} setField={form.setField} zones={zones} options={options} onSubmit={submit} submitting={submitting} problem={problem} />
    </Screen>
  );
}
