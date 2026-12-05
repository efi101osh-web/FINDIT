// Load React's building blocks.
import { useCallback, useEffect, useRef, useState } from 'react';
// Load React Native's building blocks.
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
// Load Ionicons, the free set of small pictures that ships with Expo.
import { Ionicons } from '@expo/vector-icons';
// Load the screen base.
import Screen from '../components/Screen';
// Load the button.
import Button from '../components/Button';
// Load the row of pills.
import ChoiceChips from '../components/ChoiceChips';
// Load the full-screen pick-list.
import SelectField from '../components/SelectField';
// Load the report card.
import ItemCard from '../components/ItemCard';
// Load the loading, empty and error views.
import { EmptyState, ErrorView, LoadingView } from '../components/StateViews';
// Load the loader for the allowed values.
import { useOptions } from '../hooks/useOptions';
// Load the function that lists reports.
import { listItems } from '../api/itemsApi';
// Load the plain-English names.
import { CATEGORY_LABELS, COLOUR_LABELS, labelFor } from '../utils/labels';
// Load the colours, sizes and text styles.
import { colors, MIN_TOUCH, radius, spacing, typography } from '../theme';

// How many reports to fetch at a time.
export const PAGE_SIZE = 20;
// The value that means "no filter".
const ANY = '';
// The ways the results can be sorted.
const SORTS = [
  // Newest reports first.
  { value: 'newest', label: 'Newest reports first' },
  // Oldest reports first.
  { value: 'oldest', label: 'Oldest reports first' },
  // Most recent date lost or found first.
  { value: 'eventNewest', label: 'Most recent date lost or found' },
  // Oldest date lost or found first.
  { value: 'eventOldest', label: 'Oldest date lost or found' },
];
// The lost-or-found filter choices.
const TYPES = [
  // All reports.
  { value: ANY, label: 'All' },
  // Only lost reports.
  { value: 'LOST', label: 'Lost' },
  // Only found reports.
  { value: 'FOUND', label: 'Found' },
];
// Add an "any" choice at the top of a list.
const withAny = (anyLabel, list) => [{ value: ANY, label: anyLabel }, ...list];
// Turn a list of codes into pick-list options with readable labels.
const asOptions = (codes, labels) => (codes || []).map((code) => ({ value: code, label: labelFor(labels, code) }));

// The filters when nothing is chosen.
const INITIAL_FILTERS = { reportType: ANY, category: ANY, colour: ANY, location: ANY, sort: 'newest' };

/** Search everyone's reports by words (partial words work) and filters. */
export default function SearchScreen({ navigation }) {
  // Get the allowed values and the zones.
  const { options, zones } = useOptions();
  // The text being typed in the search box.
  const [draft, setDraft] = useState('');
  // The text that was actually searched for.
  const [query, setQuery] = useState('');
  // An error about the typed text.
  const [textError, setTextError] = useState(null);
  // The chosen filters.
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  // Whether the extra filters are showing.
  const [showFilters, setShowFilters] = useState(false);
  // The results' state: loading, ready or error, with the reports, paging details and any message.
  const [state, setState] = useState({ phase: 'loading', items: [], meta: null, message: null });
  // True while the next page is loading.
  const [loadingMore, setLoadingMore] = useState(false);
  // A counter so that a slow, old answer never replaces a newer one.
  const latest = useRef(0);

  // Run a search: page 1 replaces the list, later pages are added to it.
  const run = useCallback(
    async ({ page = 1, append = false } = {}) => {
      // Number this request so that an old answer can be recognised.
      const id = ++latest.current;
      // Another page shows the footer spinner; a new search shows the loading view.
      if (append) setLoadingMore(true);
      else setState((current) => ({ ...current, phase: 'loading' }));
      // Try to search.
      try {
        // Ask the server, sending only the filters that are set.
        const reply = await listItems({
          // The words typed.
          q: query || undefined,
          // Lost or found.
          reportType: filters.reportType || undefined,
          // The category.
          category: filters.category || undefined,
          // The colour.
          colour: filters.colour || undefined,
          // The place.
          location: filters.location || undefined,
          // The sort order.
          sort: filters.sort,
          // Which page.
          page,
          // How many per page.
          limit: PAGE_SIZE,
        });
        // Ignore the answer if a newer search has started.
        if (id !== latest.current) return;
        // Show the results, adding to the list for later pages.
        setState((current) => ({ phase: 'ready', items: append ? [...current.items, ...reply.items] : reply.items, meta: reply.meta, message: null }));
      } catch (error) {
        // Show the error, unless a newer search has started.
        if (id === latest.current) setState({ phase: 'error', items: [], meta: null, message: error.message || 'Please check your connection.' });
      } finally {
        // Stop the footer spinner, unless a newer search has started.
        if (id === latest.current) setLoadingMore(false);
      }
    },
    [query, filters]
  );

  // Search again whenever the words or the filters change.
  useEffect(() => {
    // Start the search.
    run();
  }, [run]);

  // Runs when the person taps Search.
  function submit() {
    // Tidy the typed text.
    const text = draft.trim();
    // One letter is too short to search for.
    if (text.length === 1) {
      // Say so.
      setTextError('Type at least 2 letters.');
      // Stop here.
      return;
    }
    // Clear any earlier error.
    setTextError(null);
    // The same words as the search already on the screen: nothing would change, so search again by hand
    // (a report may have been added, closed or reopened since).
    if (text === query) {
      // Run the search again with the same words and filters.
      run();
      // Stop here.
      return;
    }
    // Search for this text.
    setQuery(text);
  }

  // Empty the search box.
  function clearText() {
    // Clear the typed text.
    setDraft('');
    // Clear the searched text.
    setQuery('');
    // Clear any error.
    setTextError(null);
  }

  // Make a function that changes one filter.
  const setFilter = (field) => (value) => setFilters((current) => ({ ...current, [field]: value }));
  // Count how many filters are switched on.
  const activeFilters = ['reportType', 'category', 'colour', 'location'].filter((field) => filters[field] !== ANY).length;
  // The paging details.
  const meta = state.meta;
  // True when there are more pages to load.
  const canLoadMore = state.phase === 'ready' && meta && meta.page < meta.totalPages;

  // The top of the list: search box, buttons and filters.
  const header = (
    <View>
      {/* The heading. */}
      <Text style={styles.heading}>Search</Text>
      {/* The framed search row. */}
      <View style={[styles.box, textError ? styles.boxError : null]}>
        {/* A magnifier. */}
        <Ionicons name="search-outline" size={22} color={colors.muted} />
        {/* The box to type in. */}
        <TextInput
          // The typed text.
          value={draft}
          // Do this whenever the text changes:
          onChangeText={(text) => {
            // Remember the new text.
            setDraft(text);
            // Clear any error when typing resumes.
            if (textError) setTextError(null);
          }}
          // Search when the keyboard's search key is pressed.
          onSubmitEditing={submit}
          // Example searches, as a hint.
          placeholder="Try: keys, black headphones, Winslow"
          // The hint's colour.
          placeholderTextColor={colors.muted}
          // The spoken label.
          accessibilityLabel="Search lost and found items"
          // The keyboard key says Search.
          returnKeyType="search"
          // No automatic capital letters.
          autoCapitalize="none"
          // No auto-correct.
          autoCorrect={false}
          // At most 60 characters.
          maxLength={60}
          // The style.
          style={styles.input}
        />
        {/* Show a clear button only when something is typed. */}
        {draft ? (
          // The clear button.
          <Pressable onPress={clearText} accessibilityRole="button" accessibilityLabel="Clear the search" style={styles.clear}>
            {/* A cross. */}
            <Ionicons name="close-circle" size={22} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {/* Show the typed-text error, if there is one. */}
      {textError ? <Text style={styles.error}>{textError}</Text> : null}
      {/* The Search button. */}
      <Button title="Search" onPress={submit} style={styles.searchButton} />

      {/* Choose lost, found or all. */}
      <ChoiceChips label="Show" value={filters.reportType} onChange={setFilter('reportType')} options={TYPES} style={styles.typeChips} />
      {/* The button that shows or hides the extra filters. */}
      <Pressable
        // Flip the extra filters open or closed.
        onPress={() => setShowFilters((current) => !current)}
        // Tell screen readers that this is a button.
        accessibilityRole="button"
        // Tell screen readers whether it is expanded.
        accessibilityState={{ expanded: showFilters }}
        // The spoken label, including how many filters are on.
        accessibilityLabel={`More filters${activeFilters ? `, ${activeFilters} on` : ''}`}
        // The style.
        style={styles.moreRow}
      >
        {/* The button's text. */}
        <Text style={styles.moreText}>More filters{activeFilters ? ` (${activeFilters} on)` : ''}</Text>
        {/* An arrow that points up when open and down when closed. */}
        <Ionicons name={showFilters ? 'chevron-up' : 'chevron-down'} size={20} color={colors.primary} />
      </Pressable>
      {/* The extra filters, shown only when opened. */}
      {showFilters ? (
        // The group of extra filters.
        <View>
          {/* The category pick-list. */}
          <SelectField label="Category" value={filters.category} options={withAny('Any category', asOptions(options && options.categories, CATEGORY_LABELS))} onChange={setFilter('category')} />
          {/* The colour pick-list. */}
          <SelectField label="Colour" value={filters.colour} options={withAny('Any colour', asOptions(options && options.colours, COLOUR_LABELS))} onChange={setFilter('colour')} />
          {/* The place pick-list. */}
          <SelectField label="Place" value={filters.location} options={withAny('Anywhere', zones.map((zone) => ({ value: zone.code, label: zone.label })))} onChange={setFilter('location')} />
          {/* The sort order pick-list (it needs no search box). */}
          <SelectField label="Order" value={filters.sort} options={SORTS} onChange={setFilter('sort')} searchable={false} />
          {/* A button that clears the filters but keeps the sort order. */}
          {activeFilters > 0 ? <Button title="Clear filters" variant="text" onPress={() => setFilters((current) => ({ ...INITIAL_FILTERS, sort: current.sort }))} /> : null}
        </View>
      ) : null}
      {/* How many reports were found. */}
      {state.phase === 'ready' ? (
        <Text style={styles.count} accessibilityLiveRegion="polite">
          {meta.total === 1 ? '1 report' : `${meta.total} reports`}
          {query ? ` for "${query}"` : ''}
        </Text>
      ) : null}
    </View>
  );

  // Pick what to show instead of cards: a spinner, an error with Try again, or an empty message.
  let empty = null;
  // A spinner while searching, an error with Try again after a failure.
  if (state.phase === 'loading') empty = <LoadingView message="Searching…" />;
  else if (state.phase === 'error') empty = <ErrorView message={state.message} onRetry={() => run()} />;
  else if (state.items.length === 0) {
    // Nothing matched: give search tips.
    empty = <EmptyState title="No matching reports" message="Try fewer or shorter words, or clear a filter. Partial words work: 'head' finds 'headphones'." />;
  }

  // Return the screen.
  return (
    <Screen>
      {/* The scrolling list of results. */}
      <FlatList
        // A label that the tests use to find the list.
        testID="search-results"
        // Show results only once they have loaded.
        data={state.phase === 'ready' ? state.items : []}
        // A unique key for each report.
        keyExtractor={(item) => item.id}
        // How to draw one report; tapping it opens its details.
        renderItem={({ item }) => <ItemCard item={item} zones={zones} onPress={() => navigation.navigate('ItemDetails', { id: item.id })} />}
        // The search box and filters at the top.
        ListHeaderComponent={header}
        // What to show when the list is empty.
        ListEmptyComponent={empty}
        // A Load more button at the bottom when there are more pages.
        ListFooterComponent={canLoadMore ? <Button title="Load more" variant="outline" loading={loadingMore} onPress={() => run({ page: meta.page + 1, append: true })} /> : null}
        // The list's padding.
        contentContainerStyle={styles.list}
        // Keep taps working while the keyboard is open.
        keyboardShouldPersistTaps="handled"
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
  heading: { ...typography.title, color: colors.text, marginBottom: spacing.lg },
  // box: the framed search row.
  box: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: MIN_TOUCH + 6, paddingHorizontal: spacing.md, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.inputBorder, borderRadius: radius.md },
  // boxError: a thicker red border for errors.
  boxError: { borderColor: colors.error, borderWidth: 2 },
  // input: the typed text fills the row.
  input: { ...typography.body, color: colors.text, flex: 1, paddingVertical: spacing.sm },
  // clear: a large enough tap target for the clear button.
  clear: { minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  // error: small red text.
  error: { ...typography.small, color: colors.errorText, marginTop: spacing.xs },
  // searchButton: space around the Search button.
  searchButton: { marginTop: spacing.md, marginBottom: spacing.lg },
  // typeChips: space below the lost/found pills.
  typeChips: { marginBottom: spacing.sm },
  // moreRow: the More filters button's row.
  moreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: MIN_TOUCH, marginBottom: spacing.sm },
  // moreText: the More filters text.
  moreText: { ...typography.subheading, color: colors.primary },
  // count: the small grey result count.
  count: { ...typography.small, color: colors.muted, marginVertical: spacing.md },
});
