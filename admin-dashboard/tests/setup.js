// Adds readable checks such as toBeInTheDocument() to the test tool.
import '@testing-library/jest-dom/vitest';
// Load the helpers that clean up after each test.
import { afterEach } from 'vitest';
// Load the function that clears the pretend page.
import { cleanup } from '@testing-library/react';

// After every test, remove what it drew on the pretend page and forget any saved login.
afterEach(() => {
  // Remove the drawn screens.
  cleanup();
  // Forget the saved login token.
  window.sessionStorage.clear();
});
