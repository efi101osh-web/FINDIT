// Load React's building blocks.
import { useCallback, useEffect, useState } from 'react';
// Load the function that asks the server for the allowed values.
import { getOptions } from '../api/metaApi';

// The allowed values (places, categories, ...) come from the server. They rarely change, so they
// are fetched once and remembered while the app is open. If the fetch fails, `retry` tries again.
let cached = null;
// A request already in progress, shared by every screen that asks.
let pending = null;

// Forget the remembered values (tests use this).
export function resetOptionsCache() {
  // Clear the remembered values.
  cached = null;
  // Clear the request in progress.
  pending = null;
}

// A hook that gives a screen the allowed values, loading them when needed.
export function useOptions() {
  // Start with what is remembered, and no error.
  const [state, setState] = useState({ options: cached, error: null });
  // Counts the retries so that the effect runs again.
  const [attempt, setAttempt] = useState(0);

  // Run when the screen opens, and again after a retry.
  useEffect(() => {
    // The values are already here: nothing to do.
    if (cached) return undefined;
    // Remember that this screen is still showing.
    let alive = true;
    // Reuse a request in progress, or start a new one.
    pending = pending || getOptions();
    // Wait for the answer.
    pending
      .then((options) => {
        // Remember the values for next time.
        cached = options;
        // Show them, if this screen is still open.
        if (alive) setState({ options, error: null });
      })
      .catch((error) => {
        // On failure, forget the request so that a retry starts fresh.
        pending = null;
        // Show the error, if this screen is still open.
        if (alive) setState({ options: null, error });
      });
    // Give React a function to run when the screen goes away.
    return () => {
      // Cleanup: mark this screen as gone.
      alive = false;
    };
  }, [attempt]);

  // A function the screen can call to try again.
  const retry = useCallback(() => {
    // Forget the failed request.
    pending = null;
    // Clear the error.
    setState({ options: cached, error: null });
    // Bump the counter so that the effect runs again.
    setAttempt((count) => count + 1);
  }, []);

  // The zones (places) from the options, or an empty list.
  const zones = state.options ? state.options.campusLocations : [];
  // Hand back the values, the zones, and the loading, error and retry details.
  return { options: state.options, zones, loading: !state.options && !state.error, error: state.error, retry };
}
