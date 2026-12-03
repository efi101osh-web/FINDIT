// Load React Native's building blocks.
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
// Load Ionicons, the free set of small pictures that ships with Expo.
import { Ionicons } from '@expo/vector-icons';
// Load the colours, sizes and text styles.
import { colors, radius, spacing, typography } from '../theme';
// Load the small coloured tags for status and type.
import { StatusBadge, TypeBadge } from './StatusBadge';
// Load the plain-English names and the category pictures.
import { CATEGORY_ICONS, CATEGORY_LABELS, COLOUR_LABELS, REPORT_TYPE_LABELS, STATUS_LABELS, labelFor } from '../utils/labels';
// Load the "today / yesterday" date helper.
import { formatRelativeDay } from '../utils/format';
// Load the place-wording helpers.
import { placeText, placeZoneLine } from '../utils/place';

/**
 * One report in a list. It shows only PUBLIC fields (the server never sends private ones).
 * `zones` is the server's place list, used to turn the place code into words.
 */
export default function ItemCard({ item, zones, onPress, now }) {
  // Describe the place in words.
  const place = placeText(zones, item.generalLocation, item.locationDetail);
  // A second line with the zone name, when it adds something.
  const zoneLine = placeZoneLine(zones, item.generalLocation, item.locationDetail);
  // Describe when it happened in friendly words.
  const when = formatRelativeDay(item.dateOccurred, now);
  // The plain-English category.
  const category = labelFor(CATEGORY_LABELS, item.category);
  // The plain-English colour.
  const colour = labelFor(COLOUR_LABELS, item.colour);

  // A full spoken description for screen readers.
  const summary =
    `${labelFor(REPORT_TYPE_LABELS, item.reportType)}: ${item.title}. ${category}, ${colour}. ` +
    `${place}. ${when}. Status ${labelFor(STATUS_LABELS, item.status)}.` +
    (item.isMine ? ' This is your report.' : '');

  // Tappable when a tap action is given, otherwise a plain box.
  const Wrapper = onPress ? Pressable : View;
  // The properties that only apply to the tappable version.
  const wrapperProps = onPress
    ? { onPress: () => onPress(item), accessibilityRole: 'button', accessibilityHint: 'Opens the report' }
    : {};

  // Return the card.
  return (
    <Wrapper style={styles.card} accessible accessibilityLabel={summary} {...wrapperProps}>
      {/* The picture tile on the left. */}
      <View style={styles.tile}>
        {/* The report's photo when it has one, otherwise the category's picture. */}
        {item.image && item.image.url ? (
          <Image testID="card-photo" source={{ uri: item.image.url }} style={styles.photo} accessibilityIgnoresInvertColors />
        ) : (
          <Ionicons name={CATEGORY_ICONS[item.category] || 'cube-outline'} size={28} color={colors.primary} />
        )}
      </View>
      {/* The text column on the right. */}
      <View style={styles.body}>
        {/* The type and status tags. */}
        <View style={styles.badges}>
          {/* The lost or found tag. */}
          <TypeBadge reportType={item.reportType} />
          {/* The status tag. */}
          <StatusBadge status={item.status} />
        </View>
        {/* The item title, at most two lines. */}
        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>
        {/* The category and colour on one line. */}
        <Text style={styles.meta} numberOfLines={1}>
          {category} · {colour}
        </Text>
        {/* A row for the place. */}
        <View style={styles.row}>
          {/* A location pin. */}
          <Ionicons name="location-outline" size={16} color={colors.muted} />
          {/* The place text, with the zone name when there is one. */}
          <Text style={styles.rowText} numberOfLines={1}>
            {place}
            {zoneLine ? ` · ${zoneLine}` : ''}
          </Text>
        </View>
        {/* A row for the date. */}
        <View style={styles.row}>
          {/* A calendar. */}
          <Ionicons name="calendar-outline" size={16} color={colors.muted} />
          {/* When it happened. */}
          <Text style={styles.rowText}>{when}</Text>
          {/* A tag for your own reports. */}
          {item.isMine ? <Text style={styles.mine}>Your report</Text> : null}
        </View>
      </View>
    </Wrapper>
  );
}

// The card's styles.
const styles = StyleSheet.create({
  // card: the outlined white box, laid out in a row.
  card: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.neutralTint,
  },
  // tile: the square that holds the category picture.
  tile: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  // body: the text column fills the remaining width.
  photo: { width: 56, height: 56, borderRadius: radius.md },
  body: { flex: 1 },
  // badges: tags side by side.
  badges: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.xs, flexWrap: 'wrap' },
  // title: the item title text.
  title: { ...typography.subheading, color: colors.text },
  // meta: small grey text.
  meta: { ...typography.small, color: colors.muted, marginTop: 2 },
  // row: a small picture and text on one line.
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  // rowText: small grey text that may shrink.
  rowText: { ...typography.small, color: colors.muted, flexShrink: 1 },
  // mine: the "Your report" text, pushed to the right.
  mine: { ...typography.caption, color: colors.primary, marginLeft: 'auto' },
});
