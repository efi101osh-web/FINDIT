// Load React's building blocks.
import { useCallback, useEffect, useRef, useState } from 'react';
// Load React Native's building blocks.
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
// Load the screen base.
import Screen from '../components/Screen';
// Load the button.
import Button from '../components/Button';
// Load the message box.
import Notice from '../components/Notice';
// Load the claim status tag.
import { ClaimStatusBadge } from '../components/StatusBadge';
// Load the loading, empty and error views.
import { EmptyState, ErrorView, LoadingView } from '../components/StateViews';
// Load the functions that list and withdraw my claims.
import { listMyClaims, withdrawClaim } from '../api/claimsApi';
// Load the "today / yesterday" date helper.
import { formatRelativeDay } from '../utils/format';
// Load the colours, sizes and text styles.
import { colors, radius, spacing, typography } from '../theme';

// Plain-English wording for what each claim status means for the person who made the claim.
const STATUS_MESSAGES = Object.freeze({
  // Waiting: an administrator has not decided yet.
  PENDING: 'An administrator has not decided yet.',
  // Approved: the item can be collected.
  APPROVED: 'Approved. Follow the note below to collect your item.',
  // Rejected: the claim was not accepted.
  REJECTED: 'This claim was not approved.',
  // Withdrawn: the person took the claim back.
  WITHDRAWN: 'You withdrew this claim.',
});

// One claim as a card: the item, the status, any note from the administrator, and a Withdraw button while it waits.
function ClaimCard({ claim, onOpen, onWithdraw, withdrawing }) {
  // The found item's name, or a fallback when the report is gone.
  const title = claim.foundItem ? claim.foundItem.title : 'This report is no longer available';
  // What the status means in plain words.
  const meaning = STATUS_MESSAGES[claim.status] || '';
  // A full spoken description for screen readers.
  const summary = `Claim on ${title}. ${meaning} Sent ${formatRelativeDay(claim.createdAt).toLowerCase()}.`;
  // Return the card.
  return (
    <View style={styles.card} accessible={false}>
      {/* Tapping the top of the card opens the found report (only while it still exists). */}
      <Pressable
        // Open the report when it still exists.
        onPress={claim.foundItem ? () => onOpen(claim) : undefined}
        // Read the whole summary out.
        accessibilityLabel={summary}
        // A tappable card is a button; a card with no report is plain text.
        accessibilityRole={claim.foundItem ? 'button' : 'text'}
        // Say what the tap does.
        accessibilityHint={claim.foundItem ? 'Opens the report' : undefined}
      >
        {/* The item's name. */}
        <Text style={styles.title}>{title}</Text>
        {/* The status tag. */}
        <ClaimStatusBadge status={claim.status} />
        {/* What the status means. */}
        <Text style={styles.meaning}>{meaning}</Text>
        {/* When the claim was sent. */}
        <Text style={styles.when}>Sent {formatRelativeDay(claim.createdAt).toLowerCase()}</Text>
      </Pressable>
      {/* The administrator's note (the pickup instructions, or the reason a claim was not approved). */}
      {claim.reviewNote ? (
        // A framed note.
        <View style={styles.note}>
          {/* The note's small title. */}
          <Text style={styles.noteTitle}>Note from the administrator</Text>
          {/* The note's text. */}
          <Text style={styles.noteBody}>{claim.reviewNote}</Text>
        </View>
      ) : null}
      {/* A claim that is still waiting can be taken back. */}
      {claim.status === 'PENDING' ? <Button title="Withdraw claim" variant="outline" onPress={() => onWithdraw(claim)} loading={withdrawing} style={styles.withdraw} /> : null}
    </View>
  );
}

/** Every claim you have made, newest first, with its status and any note from the administrator. */
export default function MyClaimsScreen({ navigation }) {
  // The list's state: loading, ready or error, with the claims and any message.
  const [state, setState] = useState({ phase: 'loading', claims: [], message: null });
  // True while the person pulls down to refresh.
  const [refreshing, setRefreshing] = useState(false);
  // The id of the claim being withdrawn right now, or null.
  const [withdrawingId, setWithdrawingId] = useState(null);
  // A problem message from withdrawing.
  const [problem, setProblem] = useState(null);
  // A counter so that a slow, old answer never replaces a newer one.
  const latest = useRef(0);

  // Load my claims.
  const load = useCallback(async ({ refresh = false, quiet = false } = {}) => {
    // Number this request so that an old answer can be recognised.
    const id = ++latest.current;
    // Show a spinner for a pull-down refresh, or the loading view for a normal load (not for a quiet one).
    if (refresh) setRefreshing(true);
    else if (!quiet) setState((current) => ({ ...current, phase: 'loading' }));
    // Try to get the claims.
    try {
      // Ask the server for my claims.
      const { claims } = await listMyClaims();
      // Show them, unless a newer request has started.
      if (id === latest.current) setState({ phase: 'ready', claims, message: null });
    } catch (error) {
      // Show the error, unless a newer request has started.
      if (id === latest.current) setState({ phase: 'error', claims: [], message: error.message || 'Please check your connection.' });
    } finally {
      // Stop the refresh spinner, unless a newer request has started.
      if (id === latest.current) setRefreshing(false);
    }
  }, []);

  // Load the claims when the screen opens.
  useEffect(() => {
    // Start loading.
    load();
    // Coming back to this screen: refresh quietly, so a new decision shows up.
    return navigation.addListener ? navigation.addListener('focus', () => load({ quiet: true })) : undefined;
  }, [load, navigation]);

  // Take a claim back, after the person confirms.
  async function doWithdraw(claim) {
    // Show the button's spinner on that claim.
    setWithdrawingId(claim.id);
    // Clear any earlier problem.
    setProblem(null);
    // Try to withdraw it.
    try {
      // Ask the server to withdraw the claim.
      await withdrawClaim(claim.id);
      // Show the new status.
      await load({ quiet: true });
    } catch (failure) {
      // Show why it failed.
      setProblem(failure.message || 'Could not withdraw the claim. Please try again.');
    }
    // Stop the spinner.
    setWithdrawingId(null);
  }

  // Ask the person to confirm before withdrawing.
  function confirmWithdraw(claim) {
    // Show a pop-up with two choices.
    Alert.alert('Withdraw this claim?', 'The item goes back to being open for other people to claim.', [
      // Keep it: do nothing.
      { text: 'Keep my claim', style: 'cancel' },
      // Withdraw it: run the withdraw action.
      { text: 'Withdraw claim', style: 'destructive', onPress: () => doWithdraw(claim) },
    ]);
  }

  // The top of the list: title and explanation.
  const header = (
    <View>
      {/* The title. */}
      <Text style={styles.heading}>My claims</Text>
      {/* A short explanation. */}
      <Text style={styles.lead}>The found items you have said are yours, and what the administrator decided.</Text>
      {/* Show a problem message, if there is one. */}
      {problem ? <Notice tone="error" message={problem} /> : null}
    </View>
  );

  // Pick what to show instead of cards: a spinner, an error with Try again, or an empty message.
  let empty = null;
  // Still loading: show the spinner; failed: show the error; loaded but empty: show the "no claims" message.
  if (state.phase === 'loading') empty = <LoadingView message="Loading your claims…" />;
  else if (state.phase === 'error') empty = <ErrorView message={state.message} onRetry={() => load()} />;
  else if (state.claims.length === 0) {
    // No claims yet: explain how to make one and offer a Search button.
    empty = (
      <EmptyState
        // The picture.
        icon="hand-left-outline"
        // The title.
        title="No claims yet"
        // The explanation.
        message="Open a found item that belongs to you and tap This is mine."
        // The button's label.
        actionTitle="Search found items"
        // Open the Search tab when it is tapped.
        onAction={() => navigation.navigate('Tabs', { screen: 'Search' })}
      />
    );
  }

  // Return the screen.
  return (
    <Screen edges={['left', 'right']}>
      {/* The scrolling list of claim cards. */}
      <FlatList
        // A label that the tests use to find the list.
        testID="my-claims-list"
        // Show claims only once they have loaded.
        data={state.phase === 'ready' ? state.claims : []}
        // A unique key for each claim.
        keyExtractor={(claim) => claim.id}
        // How to draw one claim.
        renderItem={({ item }) => (
          // The claim card, wired to the report screen and the withdraw action.
          <ClaimCard claim={item} onOpen={(claim) => navigation.navigate('ItemDetails', { id: claim.foundItem.id })} onWithdraw={confirmWithdraw} withdrawing={withdrawingId === item.id} />
        )}
        // The top of the list.
        ListHeaderComponent={header}
        // What to show when the list is empty.
        ListEmptyComponent={empty}
        // Pull down to refresh.
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load({ refresh: true })} colors={[colors.primary]} tintColor={colors.primary} />}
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
  // card: the framed box around one claim.
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.neutralTint, padding: spacing.lg, marginBottom: spacing.md },
  // title: the found item's name.
  title: { ...typography.heading, color: colors.text, marginBottom: spacing.sm },
  // meaning: what the status means.
  meaning: { ...typography.body, color: colors.text, marginTop: spacing.sm },
  // when: small grey text.
  when: { ...typography.small, color: colors.muted, marginTop: spacing.xs },
  // note: the framed note from the administrator.
  note: { backgroundColor: colors.primaryLight, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.md },
  // noteTitle: the note's small title.
  noteTitle: { ...typography.caption, color: colors.primary },
  // noteBody: the note's text.
  noteBody: { ...typography.body, color: colors.text, marginTop: spacing.xs },
  // withdraw: space above the Withdraw button.
  withdraw: { marginTop: spacing.md },
});
