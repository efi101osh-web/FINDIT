// Load React's building blocks for shared state.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
// Load the real login functions (tests can swap them).
import * as defaultAuthApi from '../api/authApi';
// Load the function that registers what to do when the server rejects the login.
import { setUnauthorizedHandler } from '../api/client';

// Who is logged in. This is the only truly global state in the app (D-012: Context, no Redux).
//   status: 'loading'   -> looking for a saved login when the app opens
//           'signedOut' -> show Welcome / Login / Register
//           'signedIn'  -> show the app
// When the server says the saved login is no longer valid (it expired, or the account was suspended),
// ANY request that hits that answer signs the person out, back to the Welcome screen.
// `api` can be replaced in tests.

// Create the shared holder for the login state.
const AuthContext = createContext(null);

// The component that wraps the app and shares who is logged in.
export function AuthProvider({ children, api = defaultAuthApi }) {
  // The login state: still loading, signed out or signed in.
  const [state, setState] = useState({ status: 'loading', user: null, token: null });

  // When the app opens, look for a saved login.
  useEffect(() => {
    // Remember that this part of the app is still showing.
    let alive = true;
    // Check whether a saved login still works.
    api
      .restoreSession()
      .then((session) => {
        // Ignore the answer if this part of the app has already closed.
        if (!alive) return;
        // Signed in when a session came back, otherwise signed out.
        setState(session ? { status: 'signedIn', user: session.user, token: session.token } : { status: 'signedOut', user: null, token: null });
      })
      .catch(() => {
        // On any problem, treat the person as signed out.
        if (alive) setState({ status: 'signedOut', user: null, token: null });
      });
    // Cleanup: stop reacting to the answer when this part closes.
    return () => {
      // Mark it as gone.
      alive = false;
    };
  }, [api]);

  // Register what to do when the server says the login is no longer valid.
  useEffect(() => {
    // When an expired or suspended login is detected:
    setUnauthorizedHandler(() => {
      // Forget the saved token (ignore any failure).
      Promise.resolve(api.logout()).catch(() => {});
      // Switch the app to the signed-out state.
      setState({ status: 'signedOut', user: null, token: null });
    });
    // Cleanup: remove the handler when this part closes.
    return () => setUnauthorizedHandler(null);
  }, [api]);

  // Log in with an email and password, then switch to the signed-in state.
  const signIn = useCallback(
    async (credentials) => {
      // Ask the server to log in.
      const { user, token } = await api.login(credentials);
      // Remember the user and the token in the shared state.
      setState({ status: 'signedIn', user, token });
    },
    [api]
  );

  // Create an account, then switch to the signed-in state.
  const signUp = useCallback(
    async (details) => {
      // Ask the server to register the new account.
      const { user, token } = await api.register(details);
      // Remember the user and the token in the shared state.
      setState({ status: 'signedIn', user, token });
    },
    [api]
  );

  // Log out and switch to the signed-out state.
  const signOut = useCallback(async () => {
    // Forget the token.
    await api.logout();
    // Clear the shared state.
    setState({ status: 'signedOut', user: null, token: null });
  }, [api]);

  /** After editing the profile: show the new details everywhere. */
  const updateUser = useCallback((user) => setState((current) => ({ ...current, user })), []);

  // Bundle the state and the actions into one value for every screen.
  const value = useMemo(() => ({ ...state, signIn, signUp, signOut, updateUser }), [state, signIn, signUp, signOut, updateUser]);
  // Provide it to everything inside.
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// A shortcut that lets any screen read the login state.
export function useAuth() {
  // Read the shared value.
  const value = useContext(AuthContext);
  // Using it outside the provider is a programming mistake.
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>.');
  // Hand the value back.
  return value;
}
