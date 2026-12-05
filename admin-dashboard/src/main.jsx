// Load React's standard mode, which warns about common mistakes while developing.
import { StrictMode } from 'react';
// Load the function that puts React on the web page.
import { createRoot } from 'react-dom/client';
// Load the dashboard.
import App from './App';
// Load the look of the dashboard (colours first, then everything else).
import './styles/variables.css';
// Load the rest of the styling.
import './styles/app.css';

// Draw the dashboard inside the empty <div id="root"> on the page.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
