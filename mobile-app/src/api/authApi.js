// Load the request helpers and the function that keeps the token in memory.
import { get, patch, post, setToken } from './client';
// Load the helpers for the phone's secure storage.
import { clearToken, readToken, saveToken } from './tokenStore';

// Sign up, log in, remember the login, log out (documentation/API_CONTRACT.md sections 5 and 6).

/** Looks for a saved login and checks with the server that it still works. Returns { user, token } or null. */
export async function restoreSession() {
  // Read the saved token from the phone.
  const token = await readToken();
  // No saved login was found.
  if (!token) {
    // Make sure no token is held in memory.
    setToken(null);
    // Report that nobody is logged in.
    return null;
  }
  // Put the saved token in memory so requests can use it.
  setToken(token);
  // Ask the server who this token belongs to.
  try {
    // Fetch the logged-in user's account.
    const { data } = await get('/auth/me');
    // The saved login still works: return the user and the token.
    return { user: data.user, token };
  } catch (error) {
    // A 401 means the saved token is no longer valid.
    if (error.status === 401) {
      // the saved login has expired, or the account was suspended: forget it
      setToken(null);
      // Delete the saved token from the phone.
      await clearToken();
      // Report that nobody is logged in.
      return null;
    }
    // Stay signed out on this screen.
    setToken(null); // the server could not be asked (no connection): stay signed out, but keep the saved login for next time
    // Pass the error on so the screen can explain it.
    throw error;
  }
}

// Shared by login and register: send the details, then remember the new token.
async function startSession(path, body) {
  // Ask the server to log in or register (no token is sent yet).
  const { data } = await post(path, body, { auth: false });
  // Keep the new token in memory for the next requests.
  setToken(data.token);
  // Save the new token in the phone's secure storage.
  await saveToken(data.token);
  // Return the user and the token to the screen.
  return { user: data.user, token: data.token };
}

// Log in with an email and password.
export const login = ({ email, password }) => startSession('/auth/login', { email, password });
// Create a new account (it always gets the ordinary user role).
export const register = ({ fullName, email, password }) => startSession('/auth/register', { fullName, email, password });

/** There is no server-side logout (a token cannot be revoked early; see the security plan); the app just forgets its copy. */
export async function logout() {
  // Forget the token held in memory.
  setToken(null);
  // Delete the saved token from the phone.
  await clearToken();
}

// ---- the logged-in person's own account ----------------------------------------------------------

// Update the logged-in person's own profile details.
export async function updateProfile(changes) {
  // Send the changes to the server.
  const { data } = await patch('/users/me', changes);
  // Return the updated user.
  return data.user;
}

// Change the password; the server checks the current one.
export async function changePassword({ currentPassword, newPassword }) {
  // Send both passwords to the server.
  await patch('/users/me/password', { currentPassword, newPassword });
}
