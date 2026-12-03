// Load React's building blocks.
import { useCallback, useState } from 'react';
// Load the blank form and the checks.
import { emptyValues, validateReport } from '../utils/itemValidation';

/**
 * The state of the report form: what has been typed, and what is wrong with it.
 * Typing in a field clears that field's error. Changing the zone clears the place detail,
 * because "Winslow" means nothing once the zone is the library (the server does the same).
 */
export function useReportForm(initial = emptyValues()) {
  // What has been typed so far.
  const [values, setValues] = useState(initial);
  // What is wrong with each field.
  const [errors, setErrors] = useState({});

  // Change one field; this also clears that field's error.
  const setField = useCallback((field, value) => {
    // Update the typed values.
    setValues((current) => {
      // Copy the old values with the new one.
      const next = { ...current, [field]: value };
      // A new zone makes the old place detail meaningless, so clear it.
      if (field === 'generalLocation' && value !== current.generalLocation) next.locationDetail = '';
      // Hand back the updated values.
      return next;
    });
    // Update the errors.
    setErrors((current) => {
      // If there is nothing to clear, keep them as they are.
      if (!current[field] && !(field === 'generalLocation' && current.locationDetail)) return current;
      // Clear this field's error.
      const next = { ...current, [field]: undefined };
      // A new zone also clears the place-detail error.
      if (field === 'generalLocation') next.locationDetail = undefined;
      // Hand back the updated errors.
      return next;
    });
  }, []);

  // Check every field; remember and return what is wrong.
  const check = useCallback(
    (zones) => {
      // Run all the checks.
      const found = validateReport(values, zones);
      // Show the problems.
      setErrors(found);
      // Hand them back.
      return found;
    },
    [values]
  );

  // Put the form back to blank (or to the given values).
  const reset = useCallback((next = emptyValues()) => {
    // Use the new values.
    setValues(next);
    // Clear all the errors.
    setErrors({});
  }, []);

  // Hand the form's values and actions to the screen.
  return { values, errors, setField, setErrors, check, reset };
}
