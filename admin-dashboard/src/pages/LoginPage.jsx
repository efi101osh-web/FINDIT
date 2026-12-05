// The sign-in screen.
import { useState } from 'react';
// Load the sign-in details.
import { useAuth } from '../context/AuthContext';
// Load the message box.
import Notice from '../components/Notice';

// Asks for an email and password and signs the administrator in.
export default function LoginPage() {
  // The sign-in action.
  const { signIn } = useAuth();
  // What has been typed so far.
  const [email, setEmail] = useState('');
  // The password typed so far.
  const [password, setPassword] = useState('');
  // True while the server is checking.
  const [busy, setBusy] = useState(false);
  // A message when sign-in fails.
  const [problem, setProblem] = useState(null);

  // The person pressed "Sign in".
  async function submit(event) {
    // Do not reload the page.
    event.preventDefault();
    // Forget the old message.
    setProblem(null);
    // Show that something is happening.
    setBusy(true);
    // Try to sign in.
    try {
      // Ask the server. On success the dashboard replaces this screen.
      await signIn(email.trim(), password);
    } catch (error) {
      // Show why it failed.
      setProblem(error.message);
      // Let the person try again.
      setBusy(false);
    }
  }

  // The centred sign-in card.
  return (
    <div className="login-wrap">
      <form className="login card" onSubmit={submit}>
        {/* The product name and what this is. */}
        <h1>FINDIT</h1>
        <p className="muted">Administrator sign in</p>
        {/* A problem, if there is one. */}
        {problem ? <Notice>{problem}</Notice> : null}
        {/* The two boxes. */}
        <label className="field">
          <span>Email</span>
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" required autoFocus />
        </label>
        <label className="field">
          <span>Password</span>
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
        </label>
        {/* The button. */}
        <button type="submit" className="btn btn-primary btn-wide" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
