import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as defaultAuthApi from '../api/authApi';
import { setUnauthorizedHandler } from '../api/client';

// Who is logged in. This is the only truly global state in the app (D-012: Context, no Redux).
//   status: 'loading'   -> looking for a saved login when the app opens
//           'signedOut' -> show Welcome / Login / Register
//           'signedIn'  -> show the app
// When the server says the saved login is no longer valid (it expired, or the account was suspended),
// ANY request that hits that answer signs the person out, back to the Welcome screen.
// `api` can be replaced in tests.

const AuthContext = createContext(null);

export function AuthProvider({ children, api = defaultAuthApi }) {
  const [state, setState] = useState({ status: 'loading', user: null, token: null });

  useEffect(() => {
    let alive = true;
    api
      .restoreSession()
      .then((session) => {
        if (!alive) return;
        setState(session ? { status: 'signedIn', user: session.user, token: session.token } : { status: 'signedOut', user: null, token: null });
      })
      .catch(() => {
        if (alive) setState({ status: 'signedOut', user: null, token: null });
      });
    return () => {
      alive = false;
    };
  }, [api]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      Promise.resolve(api.logout()).catch(() => {});
      setState({ status: 'signedOut', user: null, token: null });
    });
    return () => setUnauthorizedHandler(null);
  }, [api]);

  const signIn = useCallback(
    async (credentials) => {
      const { user, token } = await api.login(credentials);
      setState({ status: 'signedIn', user, token });
    },
    [api]
  );

  const signUp = useCallback(
    async (details) => {
      const { user, token } = await api.register(details);
      setState({ status: 'signedIn', user, token });
    },
    [api]
  );

  const signOut = useCallback(async () => {
    await api.logout();
    setState({ status: 'signedOut', user: null, token: null });
  }, [api]);

  /** After editing the profile: show the new details everywhere. */
  const updateUser = useCallback((user) => setState((current) => ({ ...current, user })), []);

  const value = useMemo(() => ({ ...state, signIn, signUp, signOut, updateUser }), [state, signIn, signUp, signOut, updateUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>.');
  return value;
}
