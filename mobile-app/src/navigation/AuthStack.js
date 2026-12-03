// Load the stack navigator (screens that open on top of each other).
import { createNativeStackNavigator } from '@react-navigation/native-stack';
// Load the welcome screen.
import WelcomeScreen from '../screens/WelcomeScreen';
// Load the log-in screen.
import LoginScreen from '../screens/LoginScreen';
// Load the create-account screen.
import RegisterScreen from '../screens/RegisterScreen';
// Load the colours.
import { colors } from '../theme';

// Create the stack navigator.
const Stack = createNativeStackNavigator();

// What a person sees before logging in: Welcome, then Log in or Create account.
export default function AuthStack() {
  // Return the navigator.
  return (
    <Stack.Navigator
      screenOptions={{
        // Header background colour.
        headerStyle: { backgroundColor: colors.background },
        // No line under the header.
        headerShadowVisible: false,
        // Colour of the header's back arrow and buttons.
        headerTintColor: colors.primary,
        // Colour of the header's title.
        headerTitleStyle: { color: colors.text },
        // Screen background colour.
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      {/* The welcome screen has no header. */}
      <Stack.Screen name="Welcome" component={WelcomeScreen} options={{ headerShown: false }} />
      {/* The log-in screen. */}
      <Stack.Screen name="Login" component={LoginScreen} options={{ title: 'Log in' }} />
      {/* The create-account screen. */}
      <Stack.Screen name="Register" component={RegisterScreen} options={{ title: 'Create account' }} />
    </Stack.Navigator>
  );
}
