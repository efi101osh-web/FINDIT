// Load the bottom-tab navigator.
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
// Load Ionicons, the free set of small pictures that ships with Expo.
import { Ionicons } from '@expo/vector-icons';
// Load the home screen.
import HomeScreen from '../screens/HomeScreen';
// Load the search screen.
import SearchScreen from '../screens/SearchScreen';
// Load the report screen.
import ReportScreen from '../screens/ReportScreen';
// Load the my-reports screen.
import MyReportsScreen from '../screens/MyReportsScreen';
// Load the profile screen.
import ProfileScreen from '../screens/ProfileScreen';
// Load the colours.
import { colors } from '../theme';

// Create the tab navigator.
const Tab = createBottomTabNavigator();

// [icon when not selected, icon when selected]
export const TAB_ICONS = {
  // Home tab.
  Home: ['home-outline', 'home'],
  // Search tab.
  Search: ['search-outline', 'search'],
  // Report tab.
  Report: ['add-circle-outline', 'add-circle'],
  // My reports tab.
  MyReports: ['list-outline', 'list'],
  // Profile tab.
  Profile: ['person-outline', 'person'],
};

// The five tabs along the bottom once you are logged in.
export default function MainTabs() {
  // Return the navigator.
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        // Tabs draw no header of their own.
        headerShown: false,
        // The selected tab uses the brand colour.
        tabBarActiveTintColor: colors.primary,
        // Other tabs are grey.
        tabBarInactiveTintColor: colors.muted,
        // The style of the tab label text.
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        // Tab bar background and top border.
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.neutralTint },
        // Draw the tab's picture: outline when idle, filled when selected.
        tabBarIcon: ({ focused, color, size }) => <Ionicons name={TAB_ICONS[route.name][focused ? 1 : 0]} size={size} color={color} />,
      })}
    >
      {/* The home tab. */}
      <Tab.Screen name="Home" component={HomeScreen} />
      {/* The search tab. */}
      <Tab.Screen name="Search" component={SearchScreen} />
      {/* The report tab. */}
      <Tab.Screen name="Report" component={ReportScreen} />
      {/* The my-reports tab, labelled with a space. */}
      <Tab.Screen name="MyReports" component={MyReportsScreen} options={{ tabBarLabel: 'My reports' }} />
      {/* The profile tab. */}
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
