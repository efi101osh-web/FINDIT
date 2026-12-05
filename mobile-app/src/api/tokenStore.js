// Load the phone's secure storage.
import * as SecureStore from 'expo-secure-store';

// The login token is kept in the phone's secure storage (encrypted by the phone), so you stay
// logged in when the app is closed. It is never kept anywhere else. If storage is unavailable the
// login simply lasts until the app closes; nothing breaks.

// The name the token is stored under.
const KEY = 'findit.token';

// Save the token in the phone's secure storage.
export async function saveToken(token) {
  // Try to store the token securely.
  try {
    // Save the token.
    await SecureStore.setItemAsync(KEY, token);
  } catch (error) {
    // storage unavailable: carry on without remembering the login
  }
}

// Read the saved token, or nothing if there is none.
export async function readToken() {
  // Try to read the saved token.
  try {
    // Return it, or nothing when there is none.
    return (await SecureStore.getItemAsync(KEY)) || null;
  } catch (error) {
    // Storage is unavailable: act as if nothing was saved.
    return null;
  }
}

// Delete the saved token.
export async function clearToken() {
  // Try to remove the saved token.
  try {
    // Remove it from secure storage.
    await SecureStore.deleteItemAsync(KEY);
  } catch (error) {
    // nothing to clear
  }
}
