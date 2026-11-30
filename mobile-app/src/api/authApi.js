import { get, patch, post, setToken } from './client';
import { clearToken, readToken, saveToken } from './tokenStore';

// Sign up, log in, remember the login, log out (documentation/API_CONTRACT.md sections 5 and 6).

/** Looks for a saved login and checks with the server that it still works. Returns { user, token } or null. */
export async function restoreSession() {
  const token = await readToken();
  if (!token) {
    setToken(null);
    return null;
  }
  setToken(token);
  try {
    const { data } = await get('/auth/me');
    return { user: data.user, token };
  } catch (error) {
    if (error.status === 401) {
      // the saved login has expired, or the account was suspended: forget it
      setToken(null);
      await clearToken();
      return null;
    }
    setToken(null); // the server could not be asked (no connection): stay signed out, but keep the saved login for next time
    throw error;
  }
}

async function startSession(path, body) {
  const { data } = await post(path, body, { auth: false });
  setToken(data.token);
  await saveToken(data.token);
  return { user: data.user, token: data.token };
}

export const login = ({ email, password }) => startSession('/auth/login', { email, password });
export const register = ({ fullName, email, password }) => startSession('/auth/register', { fullName, email, password });

/** There is no server-side logout (a token cannot be revoked early; see the security plan); the app just forgets its copy. */
export async function logout() {
  setToken(null);
  await clearToken();
}

// ---- the logged-in person's own account ----------------------------------------------------------

export async function updateProfile(changes) {
  const { data } = await patch('/users/me', changes);
  return data.user;
}

export async function changePassword({ currentPassword, newPassword }) {
  await patch('/users/me/password', { currentPassword, newPassword });
}
