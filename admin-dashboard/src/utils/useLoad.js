// A small helper for loading something from the server and showing it.
import { useCallback, useEffect, useRef, useState } from 'react';

// Runs `loader` now and whenever `deps` change. Gives back { data, error, loading, reload }.
// If a slower, older answer arrives after a newer one, it is ignored.
export default function useLoad(loader, deps) {
  // The answer from the server.
  const [data, setData] = useState(null);
  // The problem, if there was one.
  const [error, setError] = useState(null);
  // True while waiting for the server.
  const [loading, setLoading] = useState(true);
  // Counts the requests, so an old one can be recognised.
  const latest = useRef(0);

  // Start (or restart) the load.
  const load = useCallback(() => {
    // This request's number.
    const mine = latest.current + 1;
    // Remember it as the newest.
    latest.current = mine;
    // Show the loading state and forget the old problem.
    setLoading(true);
    // Ask the server.
    return loader()
      .then((result) => {
        // A newer request has started since: ignore this old answer.
        if (latest.current !== mine) return;
        // Keep the answer.
        setData(result);
        // No problem.
        setError(null);
      })
      .catch((problem) => {
        // A newer request has started since: ignore this old problem.
        if (latest.current !== mine) return;
        // Keep the problem so it can be shown.
        setError(problem);
      })
      .finally(() => {
        // Only the newest request may switch loading off.
        if (latest.current === mine) setLoading(false);
      });
    // `deps` is the list of things the loader depends on, passed in by the caller.
  }, deps);

  // Load when the screen opens and whenever the inputs change.
  useEffect(() => {
    // Start the load.
    load();
    // When the screen goes away, make any answer still on its way count as "old".
    return () => {
      // Count it as old.
      latest.current += 1;
    };
  }, [load]);

  // Hand back the pieces, and a way to load again.
  return { data, error, loading, reload: load };
}
