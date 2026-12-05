// The dashboard: sign in first, then the four screens.
import { useState } from 'react';
// Load the sign-in details and the places list.
import { AuthProvider, useAuth } from './context/AuthContext';
// Load the places list.
import { OptionsProvider } from './context/OptionsContext';
// Load the frame and the screens.
import Layout from './components/Layout';
// Load the sign-in screen.
import LoginPage from './pages/LoginPage';
// Load the overview screen.
import OverviewPage from './pages/OverviewPage';
// Load the reports screen.
import ReportsPage from './pages/ReportsPage';
// Load the claims screen.
import ClaimsPage from './pages/ClaimsPage';
// Load the users screen.
import UsersPage from './pages/UsersPage';

// Chooses what to show: a loading note, the sign-in screen, or the dashboard.
function Screens() {
  // Who is signed in.
  const { user, checking } = useAuth();
  // Which screen is open.
  const [page, setPage] = useState('overview');

  // A saved login is still being checked.
  if (checking) return <p className="centered">Loading…</p>;
  // No one is signed in.
  if (!user) return <LoginPage />;

  // The dashboard around the chosen screen.
  return (
    <OptionsProvider>
      <Layout page={page} onNavigate={setPage}>
        {page === 'overview' ? <OverviewPage onNavigate={setPage} /> : null}
        {page === 'reports' ? <ReportsPage /> : null}
        {page === 'claims' ? <ClaimsPage /> : null}
        {page === 'users' ? <UsersPage /> : null}
      </Layout>
    </OptionsProvider>
  );
}

// The whole dashboard, with the sign-in details shared with every screen.
export default function App() {
  // Wrap the screens so they can all read who is signed in.
  return (
    <AuthProvider>
      <Screens />
    </AuthProvider>
  );
}
