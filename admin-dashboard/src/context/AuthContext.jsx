// Who is signed in to the dashboard.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
// Load the small functions that talk to the server.
import * as api from '../api/adminApi';
// Load the token storage and the "login stopped working" hook.
import { tokenStore, setSignedOutHandler } from '../api/client';

// The shared box that holds the sign-in details.
const AuthContext = createContext(null);

// Wraps the whole dashboard and provides the sign-in details to every screen.
export function AuthProvider({ children }) {
  // The signed-in administrator, or null.
  const [user, setUser] = useState(null);
  // True while a saved login is being checked when the page opens.
  const [checking, setChecking] = useState(() => Boolean(tokenStore.get()));

  // Forget the login.
  const signOut = useCallback(() => {
    // Remove the saved token.
    tokenStore.clear();
    // No one is signed in any more.
    setUser(null);
  }, []);

  // Tell the network code to sign the person out when the server says the login is no good.
  useEffect(() => {
    // Register the handler.
    setSignedOutHandler(signOut);
  }, [signOut]);

  // When the page opens, check whether a saved login still works and belongs to an administrator.
  useEffect(() => {
    // Nothing saved: nothing to check.
    if (!tokenStore.get()) return undefined;
    // Lets the check be ignored if the page closes first.
    let cancelled = false;
    // Ask the server who the token belongs to.
    api.me()
      .then(({ user: account }) => {
        // The page has gone away.
        if (cancelled) return;
        // Only administrators may use the dashboard.
        if (account.role === 'admin') setUser(account);
        // Anyone else: forget their token.
        else tokenStore.clear();
      })
      .catch(() => {
        // The token no longer works.
        tokenStore.clear();
      })
      .finally(() => {
        // The check is over, whatever the result.
        if (!cancelled) setChecking(false);
      });
    // If the page closes first, ignore the answer.
    return () => {
      // Mark the answer as old.
      cancelled = true;
    };
  }, []);

  // Sign in with an email and password. Throws an Error with a plain message when it cannot.
  const signIn = useCallback(async (email, password) => {
    // Ask the server to check the details.
    const { user: account, token } = await api.login(email, password);
    // The dashboard is for administrators only. (The server enforces this on every admin request
    // as well; this check just gives a clear message instead of a screen full of refusals.)
    if (account.role !== 'admin') throw new Error('This account is not an administrator, so it cannot use the dashboard.');
    // Keep the token for this tab.
    tokenStore.set(token);
    // Remember who signed in.
    setUser(account);
  }, []);

  // Rebuild the shared value only when something in it changes.
  const value = useMemo(() => ({ user, checking, signIn, signOut }), [user, checking, signIn, signOut]);
  // Share it with everything inside.
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Lets a screen read the sign-in details.
export function useAuth() {
  // Find the shared box.
  const value = useContext(AuthContext);
  // The screen is not inside the provider: that is a programming mistake.
  if (!value) throw new Error('useAuth must be used inside AuthProvider.');
  // Hand back the details.
  return value;
}
