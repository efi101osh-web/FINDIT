// Load React's building blocks.
import { useCallback, useEffect, useRef, useState } from 'react';
// Load React Native's building blocks.
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
// Load Ionicons, the free set of small pictures that ships with Expo.
import { Ionicons } from '@expo/vector-icons';
// Load the screen base.
import Screen from '../components/Screen';
// Load the button.
import Button from '../components/Button';
// Load the filter pill.
import Chip from '../components/Chip';
// Load the report card.
import ItemCard from '../components/ItemCard';
// Load the loading, empty and error views.
import { EmptyState, ErrorView, LoadingView } from '../components/StateViews';
// Load the login state.
import { useAuth } from '../context/AuthContext';
// Load the loader for the allowed values.
import { useOptions } from '../hooks/useOptions';
// Load the function that lists reports.
import { listItems } from '../api/itemsApi';
// Load the first-name helper.
import { firstName } from '../utils/format';
// Load the colours, sizes and text styles.
import { colors, MIN_TOUCH, radius, spacing, typography } from '../theme';

// The three filter pills.
const FILTERS = [
  // Show everything.
  { key: 'ALL', label: 'All' },
  // Show only lost reports.
  { key: 'LOST', label: 'Lost' },
  // Show only found reports.
  { key: 'FOUND', label: 'Found' },
];

// The message shown when a filter has no reports.
const EMPTY_TEXT = {
  // No reports at all.
  ALL: 'Nobody has reported anything yet. Be the first.',
  // No lost reports.
  LOST: 'No lost items are reported right now.',
  // No found reports.
  FOUND: 'No found items are reported right now.',
};

// The home screen: a greeting, quick actions and recent reports.
export default function HomeScreen({ navigation }) {
  // Get the logged-in user.
  const { user } = useAuth();
  // Get the zones, used to turn place codes into words.
  const { zones } = useOptions();
  // Which filter is chosen.
  const [filter, setFilter] = useState('ALL');
  // The list's state: loading, ready or error, with the reports and any message.
  const [state, setState] = useState({ phase: 'loading', items: [], message: null });
  // True while the person pulls down to refresh.
  const [refreshing, setRefreshing] = useState(false);
  // The number of the newest request, so a slow, old answer never replaces a newer one.
  const latestRequest = useRef(0); // so a slow, old answer never replaces a newer one

  // Load the reports for the chosen filter.
  const load = useCallback(async (selected, { refresh = false, quiet = false } = {}) => {
    // Number this request so that an old answer can be recognised.
    const id = ++latestRequest.current;
    // Show a spinner for a pull-down refresh, or the loading view for a normal load (not for a quiet one).
    if (refresh) setRefreshing(true);
    else if (!quiet) setState((current) => ({ ...current, phase: 'loading' }));
    // Try to get the reports.
    try {
      // Ask the server, with the lost or found filter when one is chosen.
      const { items } = await listItems({ reportType: selected === 'ALL' ? undefined : selected });
      // Show them, unless a newer request has started.
      if (id === latestRequest.current) setState({ phase: 'ready', items, message: null });
    } catch (error) {
      // Show the error, unless a newer request has started.
      if (id === latestRequest.current) setState({ phase: 'error', items: [], message: error.message || 'Please check your connection.' });
    } finally {
      // Stop the refresh spinner, unless a newer request has started.
      if (id === latestRequest.current) setRefreshing(false);
    }
  }, []);

  // Load the reports when the screen opens or the filter changes.
  useEffect(() => {
    // Start loading.
    load(filter);
    // Coming back to this tab (for example after reporting something): refresh quietly.
    return navigation.addListener ? navigation.addListener('focus', () => load(filter, { quiet: true })) : undefined;
  }, [filter, load, navigation]);

  // The top of the list: greeting, actions, search and filters.
  const header = (
    <View>
      {/* A greeting that uses the first name. */}
      <Text style={styles.greeting}>Hi, {firstName(user && user.fullName) || 'there'}</Text>
      {/* A short question. */}
      <Text style={styles.lead}>What would you like to do?</Text>

      {/* The two big buttons. */}
      <View style={styles.actions}>
        {/* Start a lost report. */}
        <Button title="I lost something" onPress={() => navigation.navigate('Report', { reportType: 'LOST' })} style={styles.action} />
        {/* Start a found report. */}
        <Button title="I found something" variant="outline" onPress={() => navigation.navigate('Report', { reportType: 'FOUND' })} style={styles.action} />
      </View>

      {/* A search shortcut that opens the search screen. */}
      <Pressable
        // Open the search screen when it is tapped.
        onPress={() => navigation.navigate('Search')}
        // Tell screen readers that this is a search control.
        accessibilityRole="search"
        // The spoken label.
        accessibilityLabel="Search lost and found items"
        // The style.
        style={styles.search}
      >
        {/* A magnifier. */}
        <Ionicons name="search-outline" size={22} color={colors.muted} />
        {/* The shortcut's text. */}
        <Text style={styles.searchText}>Search lost and found items</Text>
      </Pressable>

      {/* The section title row. */}
      <View style={styles.sectionRow}>
        {/* The section title. */}
        <Text style={styles.section}>Recent reports</Text>
      </View>
      {/* The filter pills. */}
      <View style={styles.chips}>
        {/* Make one pill for each filter. */}
        {FILTERS.map((option) => (
          // A pill that is selected when it is the current filter; tapping it changes the filter.
          <Chip key={option.key} label={option.label} selected={filter === option.key} onPress={() => setFilter(option.key)} />
        ))}
      </View>
    </View>
  );

  // Pick what to show instead of cards: a spinner, an error with Try again, or an empty message.
  let empty = null;
  // A spinner while loading, an error with Try again after a failure.
  if (state.phase === 'loading') empty = <LoadingView message="Loading reports…" />;
  else if (state.phase === 'error') empty = <ErrorView message={state.message} onRetry={() => load(filter)} />;
  else if (state.items.length === 0) empty = <EmptyState title="Nothing here yet" message={EMPTY_TEXT[filter]} />;

  // Return the screen.
  return (
    <Screen>
      {/* The scrolling list of cards. */}
      <FlatList
        // A label that the tests use to find the list.
        testID="items-list"
        // Show reports only once they have loaded.
        data={state.phase === 'ready' ? state.items : []}
        // A unique key for each report.
        keyExtractor={(item) => item.id}
        // How to draw one report; tapping it opens its details.
        renderItem={({ item }) => <ItemCard item={item} zones={zones} onPress={() => navigation.navigate('ItemDetails', { id: item.id })} />}
        // The top of the list.
        ListHeaderComponent={header}
        // What to show when the list is empty.
        ListEmptyComponent={empty}
        // Pull down to refresh.
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(filter, { refresh: true })} colors={[colors.primary]} tintColor={colors.primary} />}
        // The list's padding.
        contentContainerStyle={styles.list}
        // Hide the scroll bar.
        showsVerticalScrollIndicator={false}
        // Keep taps working while the keyboard is open.
        keyboardShouldPersistTaps="handled"
      />
    </Screen>
  );
}

// The screen's styles.
const styles = StyleSheet.create({
  // list: padding around the list.
  list: { padding: spacing.lg, flexGrow: 1 },
  // greeting: the large greeting text.
  greeting: { ...typography.title, color: colors.text },
  // lead: the grey sentence under the greeting.
  lead: { ...typography.body, color: colors.muted, marginTop: spacing.xs, marginBottom: spacing.lg },
  // actions: the two big buttons, with gaps.
  actions: { gap: spacing.md, marginBottom: spacing.lg },
  // action: each button stretches across the screen.
  action: { alignSelf: 'stretch' },
  // search: the framed search shortcut.
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH + 6,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.inputBorder,
    borderRadius: radius.md,
    marginBottom: spacing.lg,
  },
  // searchText: the shortcut's grey text.
  searchText: { ...typography.body, color: colors.muted },
  // sectionRow: space around the section title.
  sectionRow: { marginTop: spacing.sm, marginBottom: spacing.sm },
  // section: the section title text.
  section: { ...typography.heading, color: colors.text },
  // chips: the filter pills side by side.
  chips: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
});
