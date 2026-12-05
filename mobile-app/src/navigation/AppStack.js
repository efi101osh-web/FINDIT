// Load the stack navigator (screens that open on top of each other).
import { createNativeStackNavigator } from '@react-navigation/native-stack';
// Load the five-tab screen.
import MainTabs from './MainTabs';
// Load the screen that shows one report.
import ItemDetailsScreen from '../screens/ItemDetailsScreen';
// Load the screen for editing a report.
import EditReportScreen from '../screens/EditReportScreen';
// Load the screen for editing the profile.
import EditProfileScreen from '../screens/EditProfileScreen';
// Load the screen for changing the password.
import ChangePasswordScreen from '../screens/ChangePasswordScreen';
// Load the screen for claiming a found item.
import ClaimScreen from '../screens/ClaimScreen';
// Load the screen that lists my claims.
import MyClaimsScreen from '../screens/MyClaimsScreen';
// Load the colours.
import { colors } from '../theme';

// Create the stack navigator.
const Stack = createNativeStackNavigator();

// The logged-in app: the five tabs, and the screens that open on top of them
// (one report in full, editing your own report, claiming a found item, my claims, editing your profile,
// changing your password).
export default function AppStack() {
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
      {/* The tabs fill the screen with no header of their own. */}
      <Stack.Screen name="Tabs" component={MainTabs} options={{ headerShown: false }} />
      {/* The report details screen, titled Report. */}
      <Stack.Screen name="ItemDetails" component={ItemDetailsScreen} options={{ title: 'Report' }} />
      {/* The edit-report screen. */}
      <Stack.Screen name="EditReport" component={EditReportScreen} options={{ title: 'Edit report' }} />
      {/* The form for claiming a found item. */}
      <Stack.Screen name="Claim" component={ClaimScreen} options={{ title: 'Claim this item' }} />
      {/* The list of my claims. */}
      <Stack.Screen name="MyClaims" component={MyClaimsScreen} options={{ title: 'My claims' }} />
      {/* The edit-profile screen. */}
      <Stack.Screen name="EditProfile" component={EditProfileScreen} options={{ title: 'Edit profile' }} />
      {/* The change-password screen. */}
      <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} options={{ title: 'Change password' }} />
    </Stack.Navigator>
  );
}
