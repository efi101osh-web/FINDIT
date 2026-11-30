import * as SecureStore from 'expo-secure-store';

// The login token is kept in the phone's secure storage (encrypted by the phone), so you stay
// logged in when the app is closed. It is never kept anywhere else. If storage is unavailable the
// login simply lasts until the app closes; nothing breaks.

const KEY = 'findit.token';

export async function saveToken(token) {
  try {
    await SecureStore.setItemAsync(KEY, token);
  } catch (error) {
    // storage unavailable: carry on without remembering the login
  }
}

export async function readToken() {
  try {
    return (await SecureStore.getItemAsync(KEY)) || null;
  } catch (error) {
    return null;
  }
}

export async function clearToken() {
  try {
    await SecureStore.deleteItemAsync(KEY);
  } catch (error) {
    // nothing to clear
  }
}
