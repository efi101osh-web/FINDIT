// The lists of allowed values from the backend (mainly the campus places), loaded once.
import { createContext, useContext, useEffect, useState } from 'react';
// Load the function that asks the backend for the lists.
import { getOptions } from '../api/adminApi';

// The shared box that holds the lists.
const OptionsContext = createContext({ zones: [] });

// Loads the lists once when the dashboard opens and shares them with every screen.
export function OptionsProvider({ children }) {
  // The campus places, empty until they have loaded.
  const [zones, setZones] = useState([]);

  // Ask the backend once.
  useEffect(() => {
    // Lets the answer be ignored if the screen closes first.
    let cancelled = false;
    // Fetch the lists.
    getOptions()
      .then((options) => {
        // Keep the places unless the screen has gone.
        if (!cancelled) setZones(options.campusLocations || []);
      })
      .catch(() => {
        // The dashboard still works without them: places are then shown from their codes.
      });
    // If the screen closes first, ignore the answer.
    return () => {
      // Mark the answer as old.
      cancelled = true;
    };
  }, []);

  // Share the places with everything inside.
  return <OptionsContext.Provider value={{ zones }}>{children}</OptionsContext.Provider>;
}

// Lets a screen read the lists.
export function useOptions() {
  // Hand back the shared lists.
  return useContext(OptionsContext);
}
