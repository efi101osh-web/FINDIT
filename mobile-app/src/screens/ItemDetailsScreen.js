// Load React's building blocks.
import { useCallback, useEffect, useState } from 'react';
// Load React Native's building blocks.
import { Alert, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
// Load Ionicons, the free set of small pictures that ships with Expo.
import { Ionicons } from '@expo/vector-icons';
// Load the safe-area view, which keeps content clear of notches.
import { SafeAreaView } from 'react-native-safe-area-context';
// Load the button.
import Button from '../components/Button';
// Load the message box.
import Notice from '../components/Notice';
// Load the status and type tags.
import { StatusBadge, TypeBadge } from '../components/StatusBadge';
// Load the loading, empty and error views.
import { EmptyState, ErrorView, LoadingView } from '../components/StateViews';
// Load the loader for the allowed values.
import { useOptions } from '../hooks/useOptions';
// Load the functions that close and fetch a report.
import { closeItem, getItem } from '../api/itemsApi';
// Load the plain-English names and the category pictures.
import { CATEGORY_ICONS, CATEGORY_LABELS, COLOUR_LABELS, TIME_BAND_LABELS, labelFor } from '../utils/labels';
// Load the date helpers.
import { formatDate, formatRelativeDay } from '../utils/format';
// Load the place-wording helpers.
import { placeText, zoneLabel } from '../utils/place';
// Load the helper that asks the photo service for a smaller copy of a picture.
import { resizedPhotoUrl } from '../utils/photos';
// Load the colours, sizes and text styles.
import { colors, radius, spacing, typography } from '../theme';

// The statuses in which the owner may still edit or close the report.
const OWNER_CAN_CHANGE = ['OPEN', 'POTENTIAL_MATCH'];
// The statuses in which someone else may still claim a found item (the same list as the server's).
const CLAIMABLE = ['OPEN', 'POTENTIAL_MATCH', 'UNDER_VERIFICATION'];

// One fact row: a small picture, a label and its value.
function Fact({ icon, label, value }) {
  // Return the row.
  return (
    <View style={styles.fact} accessible accessibilityLabel={`${label}: ${value}`}>
      {/* The small picture. */}
      <Ionicons name={icon} size={20} color={colors.primary} />
      {/* The text beside it. */}
      <View style={styles.factText}>
        {/* The label. */}
        <Text style={styles.factLabel}>{label}</Text>
        {/* The value. */}
        <Text style={styles.factValue}>{value}</Text>
      </View>
    </View>
  );
}

/** One report in full. Everyone sees the public facts; only the reporter sees the private ones. */
export default function ItemDetailsScreen({ navigation, route }) {
  // The id of the report to show.
  const { id } = route.params;
  // Get the zones, used to turn place codes into words.
  const { zones } = useOptions();
  // The screen's state: loading, ready or error.
  const [state, setState] = useState({ phase: 'loading', item: null, message: null, status: null });
  // True while the report is being closed.
  const [closing, setClosing] = useState(false);
  // A problem message from closing.
  const [problem, setProblem] = useState(null);

  // Load the report from the server.
  const load = useCallback(
    async (quiet = false) => {
      // Show the loading view, unless this is a quiet refresh.
      if (!quiet) setState({ phase: 'loading', item: null, message: null, status: null });
      // Try to load the report.
      try {
        // Fetch the report.
        const item = await getItem(id);
        // Show it.
        setState({ phase: 'ready', item, message: null, status: null });
      } catch (failure) {
        // Show the error, together with the status code.
        setState({ phase: 'error', item: null, message: failure.message || 'Please check your connection.', status: failure.status });
      }
    },
    [id]
  );

  // Load the report when the screen opens.
  useEffect(() => {
    // Start loading.
    load();
    // Coming back from the edit screen: show the changes.
    return navigation.addListener ? navigation.addListener('focus', () => load(true)) : undefined;
  }, [load, navigation]);

  // Close the report on the server.
  async function doClose() {
    // Show the button's spinner.
    setClosing(true);
    // Clear any earlier problem.
    setProblem(null);
    // Try to close it.
    try {
      // Ask the server to close it.
      const item = await closeItem(id, {});
      // Show the updated report.
      setState({ phase: 'ready', item, message: null, status: null });
    } catch (failure) {
      // Show why it failed.
      setProblem(failure.message || 'Could not close the report. Please try again.');
    }
    // Stop the spinner.
    setClosing(false);
  }

  // Ask the person to confirm before closing.
  function confirmClose() {
    // Show a pop-up with two choices.
    Alert.alert('Close this report?', 'It will disappear from the public list. You will still see it in My reports.', [
      // Keep it open: do nothing.
      { text: 'Keep it open', style: 'cancel' },
      // Close it: run the close action.
      { text: 'Close report', style: 'destructive', onPress: doClose },
    ]);
  }

  // Wrap the content in a screen that avoids notches.
  const frame = (child) => <SafeAreaView style={styles.safe} edges={['left', 'right']}>{child}</SafeAreaView>;

  // Still loading: show the loading view.
  if (state.phase === 'loading') return frame(<LoadingView message="Loading the report…" />);
  // The report could not be loaded.
  if (state.phase === 'error') {
    // Not found: say that the report is not available.
    if (state.status === 404) return frame(<EmptyState icon="eye-off-outline" title="This report is not available" message="It may have been closed or removed." actionTitle="Go back" onAction={() => navigation.goBack()} />);
    // Any other failure: show the error with a Try again button.
    return frame(<ErrorView message={state.message} onRetry={() => load()} />);
  }

  // The loaded report.
  const { item } = state;
  // True for a found report.
  const found = item.reportType === 'FOUND';
  // The zone's name.
  const zone = zoneLabel(zones, item.generalLocation);
  // The place in words.
  const place = placeText(zones, item.generalLocation, item.locationDetail);
  // The date, plus the time of day when it is known.
  const when = `${formatDate(item.dateOccurred)}${item.approximateTime && item.approximateTime !== 'UNKNOWN' ? ` · ${labelFor(TIME_BAND_LABELS, item.approximateTime)}` : ''}`;
  // The owner can edit or close only while it is open or a possible match.
  const canChange = item.isMine && OWNER_CAN_CHANGE.includes(item.status);

  // Show the report inside the frame.
  return frame(
    // A scrolling area.
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {/* The big picture tile. */}
      {/* The report's photos, one under the other, or the category's picture when there are none. */}
      {item.images && item.images.length > 0 ? (
        item.images.map((photo, index) => (
          <Image
            key={photo.publicId}
            source={{ uri: resizedPhotoUrl(photo.url, 900) }}
            style={styles.photo}
            accessible
            accessibilityLabel={`Photo ${index + 1} of ${item.images.length}`}
          />
        ))
      ) : (
        <View style={styles.tile} accessible={false}>
          <Ionicons name={CATEGORY_ICONS[item.category] || 'cube-outline'} size={44} color={colors.primary} />
        </View>
      )}
      {/* The tags row. */}
      <View style={styles.badges}>
        {/* The lost or found tag. */}
        <TypeBadge reportType={item.reportType} />
        {/* The status tag. */}
        <StatusBadge status={item.status} />
        {/* A tag for your own reports. */}
        {item.isMine ? <Text style={styles.mine}>Your report</Text> : null}
      </View>
      {/* The title. */}
      <Text style={styles.title} accessibilityRole="header">
        {item.title}
      </Text>
      {/* When it was reported. */}
      <Text style={styles.reported}>Reported {formatRelativeDay(item.createdAt).toLowerCase()}</Text>

      {/* The card of facts. */}
      <View style={styles.card}>
        {/* The category. */}
        <Fact icon="pricetag-outline" label="Category" value={labelFor(CATEGORY_LABELS, item.category)} />
        {/* The colour. */}
        <Fact icon="color-palette-outline" label="Colour" value={labelFor(COLOUR_LABELS, item.colour)} />
        {/* The brand, when there is one. */}
        {item.brand ? <Fact icon="ribbon-outline" label="Brand" value={item.brand} /> : null}
        {/* Where it happened, with the zone name when that helps. */}
        <Fact icon="location-outline" label={found ? 'Where it was found' : 'Where it was lost'} value={zone && zone !== place ? `${place} (${zone})` : place} />
        {/* When it happened. */}
        <Fact icon="calendar-outline" label={found ? 'When it was found' : 'When it was lost'} value={when} />
      </View>

      {/* The description heading. */}
      <Text style={styles.section}>Description</Text>
      {/* The description text. */}
      <Text style={styles.body}>{item.description}</Text>

      {/* For found items, say whether they were handed to an office. */}
      {found ? (
        // The note about the office.
        <Notice message={item.handedToOffice ? 'This item was handed to an authorised office.' : 'This item has not been handed to an office yet.'} />
      ) : null}

      {/* Only the owner sees the private box. */}
      {item.isMine ? (
        // The private box.
        <View style={styles.privateBox}>
          {/* Its title. */}
          <Text style={styles.privateTitle}>Only you and administrators can see this</Text>
          {/* The private details heading. */}
          <Text style={styles.privateLabel}>Private details</Text>
          {/* The private details text. */}
          <Text style={styles.body}>{item.privateDetails || 'None added.'}</Text>
          {/* Found reports also show where the item is kept. */}
          {found ? (
            // Group the two lines.
            <>
              {/* The heading. */}
              <Text style={styles.privateLabel}>Where it is kept</Text>
              {/* The storage location. */}
              <Text style={styles.body}>{item.privateStorageLocation || 'Not added.'}</Text>
            </>
          ) : null}
          {/* Closed reports also show when and why they were closed. */}
          {item.status === 'CLOSED' ? (
            // Group the two lines.
            <>
              {/* The heading. */}
              <Text style={styles.privateLabel}>Closed on</Text>
              {/* The closing details. */}
              <Text style={styles.body}>
                {formatDate(item.closedAt)}
                {item.closeReason ? `. Reason: ${item.closeReason}` : ''}
              </Text>
            </>
          ) : null}
        </View>
      ) : null}

      {/* Show a problem message, if there is one. */}
      {problem ? <Notice tone="error" message={problem} /> : null}

      {/* Edit and close buttons, only for the owner and only while allowed. */}
      {canChange ? (
        // The buttons.
        <View style={styles.actions}>
          {/* Open the edit screen. */}
          <Button title="Edit report" onPress={() => navigation.navigate('EditReport', { id })} />
          {/* Close the report after a confirmation. */}
          <Button title="Close report" variant="outline" onPress={confirmClose} loading={closing} style={styles.second} />
        </View>
      ) : null}
      {/* Tell the owner why a report that is being handled cannot be edited. */}
      {item.isMine && !canChange && item.status !== 'CLOSED' ? <Notice message="This report is being handled, so it can no longer be edited or closed from here." /> : null}
      {/* Other people can claim a found item that is still waiting for its owner. */}
      {!item.isMine && found && CLAIMABLE.includes(item.status) ? (
        // The claim box.
        <View style={styles.actions}>
          {/* Say what claiming involves. */}
          <Notice message="Is this yours? Tell us why and give a private proof. Only administrators read it." />
          {/* Open the claim form for this report. */}
          <Button title="This is mine" onPress={() => navigation.navigate('Claim', { foundItemId: item.id, title: item.title })} />
        </View>
      ) : null}
      {/* A found item that is already approved or returned cannot be claimed any more. */}
      {!item.isMine && found && !CLAIMABLE.includes(item.status) ? <Notice message="This item has already been claimed." /> : null}
    </ScrollView>
  );
}

// The screen's styles.
const styles = StyleSheet.create({
  // safe: fills the screen with the background colour.
  safe: { flex: 1, backgroundColor: colors.background },
  // content: padding around the report.
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  // tile: the big picture tile, centred.
  tile: { width: 96, height: 96, borderRadius: radius.lg, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: spacing.lg },
  // photo: a report photo, full width, in a 4 to 3 frame.
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg, backgroundColor: colors.primaryLight, marginBottom: spacing.md },
  // badges: the tags side by side.
  badges: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap', marginBottom: spacing.sm },
  // mine: the "Your report" text, pushed to the right.
  mine: { ...typography.caption, color: colors.primary, marginLeft: 'auto' },
  // title: the report's title.
  title: { ...typography.title, color: colors.text },
  // reported: small grey text.
  reported: { ...typography.small, color: colors.muted, marginTop: spacing.xs, marginBottom: spacing.lg },
  // card: the framed card of facts.
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.neutralTint, padding: spacing.md, gap: spacing.md, marginBottom: spacing.lg },
  // fact: a picture and text on one line.
  fact: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  // factText: the text takes the remaining width.
  factText: { flex: 1 },
  // factLabel: the small grey label.
  factLabel: { ...typography.caption, color: colors.muted },
  // factValue: the value text.
  factValue: { ...typography.body, color: colors.text },
  // section: a section heading.
  section: { ...typography.heading, color: colors.text, marginBottom: spacing.xs },
  // body: normal reading text.
  body: { ...typography.body, color: colors.text, marginBottom: spacing.md },
  // privateBox: the framed private box.
  privateBox: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.primary, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.lg },
  // privateTitle: the private box's title.
  privateTitle: { ...typography.subheading, color: colors.primary, marginBottom: spacing.sm },
  // privateLabel: a small grey label in the private box.
  privateLabel: { ...typography.caption, color: colors.muted },
  // actions: space above the buttons.
  actions: { marginTop: spacing.sm },
  // second: space above the second button.
  second: { marginTop: spacing.md },
});
