// Load Vite's settings helper.
import { defineConfig } from 'vite';
// Load the plugin that lets Vite build React (JSX) code.
import react from '@vitejs/plugin-react';

// The settings for the dashboard's build tool and its tests.
export default defineConfig({
  // Understand React code.
  plugins: [react()],
  server: {
    // The backend only allows this address (CORS_ORIGINS in backend/.env), so it must not change.
    port: 5173,
    // If the port is busy, stop with an error instead of quietly choosing another one.
    strictPort: true,
  },
  test: {
    // Run the tests in a pretend browser.
    environment: 'jsdom',
    // Load the test helpers before every test file.
    setupFiles: ['./tests/setup.js'],
    // Do not process the CSS files in tests.
    css: false,
  },
});
