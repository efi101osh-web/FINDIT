// Waits until a value has stopped changing for a moment, so typing does not ask the server on every key.
import { useEffect, useState } from 'react';

// Returns `value`, but only after it has stayed the same for `delay` milliseconds.
export default function useDebounced(value, delay = 300) {
  // The settled value.
  const [settled, setSettled] = useState(value);
  // Start a timer each time the value changes.
  useEffect(() => {
    // After the delay, accept the new value.
    const timer = setTimeout(() => setSettled(value), delay);
    // If the value changes again first, cancel the timer.
    return () => clearTimeout(timer);
  }, [value, delay]);
  // Hand back the settled value.
  return settled;
}
