// Load the phone's status bar (the clock and battery strip).
import { StatusBar } from 'expo-status-bar';
// Load the helper that keeps content clear of notches and system bars.
import { SafeAreaProvider } from 'react-native-safe-area-context';
// Load the container that holds all screen navigation.
import { NavigationContainer } from '@react-navigation/native';
// Load the provider that shares the logged-in user with every screen.
import { AuthProvider } from './src/context/AuthContext';
// Load the component that chooses which screens to show.
import RootNavigator from './src/navigation/RootNavigator';
// Load the colours used by the navigation bars.
import { navigationTheme } from './src/theme/navigationTheme';

// The root component: the whole app starts here.
export default function App() {
  // Return the screen, built from nested pieces.
  return (
    <SafeAreaProvider>
      {/* Share the login state with every screen below. */}
      <AuthProvider>
        {/* Hold the navigation state, using the app's colours. */}
        <NavigationContainer theme={navigationTheme}>
          {/* Show the login screens or the main screens. */}
          <RootNavigator />
        </NavigationContainer>
        {/* Show dark text in the top status strip. */}
        <StatusBar style="dark" />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
