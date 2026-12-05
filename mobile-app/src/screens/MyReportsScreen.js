// Load React's building blocks.
import { useCallback, useEffect, useRef, useState } from 'react';
// Load React Native's building blocks.
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
// Load the screen base.
import Screen from '../components/Screen';
// Load the filter pill.
import Chip from '../components/Chip';
// Load the report card.
import ItemCard from '../components/ItemCard';
// Load the loading, empty and error views.
import { EmptyState, ErrorView, LoadingView } from '../components/StateViews';
// Load the loader for the allowed values.
import { useOptions } from '../hooks/useOptions';
// Load the function that lists my reports.
import { listMine } from '../api/itemsApi';
// Load the colours, sizes and text styles.
import { colors, spacing, typography } from '../theme';

// The three filter pills.
const FILTERS = [
  // Show everything.
  { key: 'ALL', label: 'All' },
  // Show only lost reports.
  { key: 'LOST', label: 'Lost' },
  // Show only found reports.
  { key: 'FOUND', label: 'Found' },
];

/** Everything you have reported, newest first, including reports you closed. */
export default function MyReportsScreen({ navigation }) {
  // Get the zones, used to turn place codes into words.
  const { zones } = useOptions();
  // Which filter is chosen.
  const [filter, setFilter] = useState('ALL');
  // The list's state: loading, ready or error, with the reports and any message.
  const [state, setState] = useState({ phase: 'loading', items: [], message: null });
  // True while the person pulls down to refresh.
  const [refreshing, setRefreshing] = useState(false);
  // A counter so that a slow, old answer never replaces a newer one.
  const latest = useRef(0);

  // Load my reports for the chosen filter.
  const load = useCallback(async (selected, { refresh = false, quiet = false } = {}) => {
    // Number this request so that an old answer can be recognised.
    const id = ++latest.current;
    // Show a spinner for a pull-down refresh, or the loading view for a normal load (not for a quiet one).
    if (refresh) setRefreshing(true);
    else if (!quiet) setState((current) => ({ ...current, phase: 'loading' }));
    // Try to get the reports.
    try {
      // Ask the server for my reports, with the filter when one is chosen.
      const { items } = await listMine({ reportType: selected === 'ALL' ? undefined : selected });
      // Show them, unless a newer request has started.
      if (id === latest.current) setState({ phase: 'ready', items, message: null });
    } catch (error) {
      // Show the error, unless a newer request has started.
      if (id === latest.current) setState({ phase: 'error', items: [], message: error.message || 'Please check your connection.' });
    } finally {
      // Stop the refresh spinner, unless a newer request has started.
      if (id === latest.current) setRefreshing(false);
    }
  }, []);

  // Load the reports when the screen opens or the filter changes.
  useEffect(() => {
    // Start loading.
    load(filter);
    // Coming back to this tab (for example after reporting or closing something): refresh quietly.
    return navigation.addListener ? navigation.addListener('focus', () => load(filter, { quiet: true })) : undefined;
  }, [filter, load, navigation]);

  // The top of the list: title, explanation and filters.
  const header = (
    <View>
      {/* The title. */}
      <Text style={styles.heading}>My reports</Text>
      {/* A short explanation. */}
      <Text style={styles.lead}>Everything you have reported, including reports you closed.</Text>
      {/* The filter pills. */}
      <View style={styles.chips}>
        {/* Make one pill for each filter. */}
        {FILTERS.map((option) => (
          // A pill that is selected when it is the current filter.
          <Chip key={option.key} label={option.label} selected={filter === option.key} onPress={() => setFilter(option.key)} />
        ))}
      </View>
    </View>
  );

  // Pick what to show instead of cards: a spinner, an error with Try again, or an empty message.
  let empty = null;
  // A spinner while loading, an error with Try again after a failure.
  if (state.phase === 'loading') empty = <LoadingView message="Loading your reports…" />;
  else if (state.phase === 'error') empty = <ErrorView message={state.message} onRetry={() => load(filter)} />;
  else if (state.items.length === 0) {
    // Nothing reported yet: explain and offer a Report button.
    empty = (
      <EmptyState
        // The picture.
        icon="list-outline"
        // The title.
        title="No reports here yet"
        // The explanation changes with the filter.
        message={filter === 'ALL' ? 'When you report something lost or found, it will appear here.' : `You have no ${filter.toLowerCase()} reports.`}
        // The button's label.
        actionTitle="Report something"
        // Open the Report tab when it is tapped.
        onAction={() => navigation.navigate('Report')}
      />
    );
  }

  // Return the screen.
  return (
    <Screen>
      {/* The scrolling list of cards. */}
      <FlatList
        // A label that the tests use to find the list.
        testID="my-reports-list"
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
      />
    </Screen>
  );
}

// The screen's styles.
const styles = StyleSheet.create({
  // list: padding around the list.
  list: { padding: spacing.lg, flexGrow: 1 },
  // heading: the large title.
  heading: { ...typography.title, color: colors.text },
  // lead: the grey sentence under the title.
  lead: { ...typography.body, color: colors.muted, marginTop: spacing.xs, marginBottom: spacing.lg },
  // chips: the filter pills side by side.
  chips: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
});
