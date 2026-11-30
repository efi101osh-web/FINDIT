import { useCallback, useEffect, useState } from 'react';
import { getOptions } from '../api/metaApi';

// The allowed values (places, categories, ...) come from the server. They rarely change, so they
// are fetched once and remembered while the app is open. If the fetch fails, `retry` tries again.
let cached = null;
let pending = null;

export function resetOptionsCache() {
  cached = null;
  pending = null;
}

export function useOptions() {
  const [state, setState] = useState({ options: cached, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (cached) return undefined;
    let alive = true;
    pending = pending || getOptions();
    pending
      .then((options) => {
        cached = options;
        if (alive) setState({ options, error: null });
      })
      .catch((error) => {
        pending = null;
        if (alive) setState({ options: null, error });
      });
    return () => {
      alive = false;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    pending = null;
    setState({ options: cached, error: null });
    setAttempt((count) => count + 1);
  }, []);

  const zones = state.options ? state.options.campusLocations : [];
  return { options: state.options, zones, loading: !state.options && !state.error, error: state.error, retry };
}
