// Load the login state.
import { useAuth } from '../context/AuthContext';
// Load the loading view.
import { LoadingView } from '../components/StateViews';
// Load the logged-out screens.
import AuthStack from './AuthStack';
// Load the logged-in screens.
import AppStack from './AppStack';

// Chooses between the logged-out screens and the app, from the login state alone.
export default function RootNavigator() {
  // Read the login status.
  const { status } = useAuth();
  // Still looking for a saved login: show a loading view.
  if (status === 'loading') return <LoadingView message="Opening FINDIT…" />;
  // Signed in: show the app; otherwise show the login screens.
  return status === 'signedIn' ? <AppStack /> : <AuthStack />;
}
