// Load React's building blocks.
import { useMemo, useState } from 'react';
// Load React Native's building blocks.
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
// Load Ionicons, the free set of small pictures that ships with Expo.
import { Ionicons } from '@expo/vector-icons';
// Load the safe-area view, which keeps content clear of notches.
import { SafeAreaView } from 'react-native-safe-area-context';
// Load the colours, sizes and text styles.
import { colors, MIN_TOUCH, radius, spacing, typography } from '../theme';

/**
 * A box that shows the chosen option and, when tapped, opens a full-screen list to choose from.
 * Used for long lists (the campus zones, the halls, the churches). `options` is [{ value, label }].
 * A list of more than 12 gets a search box.
 */
export default function SelectField({ label, value, options, onChange, error, helper, placeholder = 'Choose…', searchable, style }) {
  // Whether the list is open.
  const [open, setOpen] = useState(false);
  // The text typed into the search box.
  const [filter, setFilter] = useState('');
  // The option that matches the chosen value.
  const selected = options.find((option) => option.value === value);
  // Show the search box only for long lists, unless told otherwise.
  const showSearch = searchable === undefined ? options.length > 12 : searchable;

  // The options left after filtering by the search text.
  const shown = useMemo(() => {
    // Tidy the search text.
    const needle = filter.trim().toLowerCase();
    // Keep the options that contain the search text, or all of them when nothing is typed.
    return needle ? options.filter((option) => option.label.toLowerCase().includes(needle)) : options;
  }, [options, filter]);

  // Close the list and clear the search.
  const close = () => {
    // Close the list.
    setOpen(false);
    // Clear the search text.
    setFilter('');
  };
  // Choose an option.
  const choose = (option) => {
    // Report the choice to the screen.
    onChange(option.value);
    // Close the list.
    close();
  };

  // Return the field.
  return (
    <View style={[styles.wrap, style]}>
      {/* The label. */}
      <Text style={styles.label}>{label}</Text>
      {/* The tappable box that shows the choice. */}
      <Pressable
        // Open the list when it is tapped.
        onPress={() => setOpen(true)}
        // Tell screen readers that this is a button.
        accessibilityRole="button"
        // The spoken label includes the current choice.
        accessibilityLabel={`${label}: ${selected ? selected.label : 'not chosen'}`}
        // Tell screen readers that it opens a list.
        accessibilityHint="Opens a list to choose from"
        // Use a red border when there is an error.
        style={[styles.box, error ? styles.boxError : null]}
      >
        {/* The shown value, in grey when nothing is chosen. */}
        <Text style={[styles.value, !selected && styles.placeholder]} numberOfLines={2}>
          {selected ? selected.label : placeholder}
        </Text>
        {/* A small down arrow. */}
        <Ionicons name="chevron-down" size={20} color={colors.muted} />
      </Pressable>
      {/* Show the error, or else the helper text, or nothing. */}
      {error ? (
        // The error text; screen readers announce it politely.
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : helper ? (
        // The helper text.
        <Text style={styles.helper}>{helper}</Text>
      ) : null}

      {/* The full-screen list that slides up. */}
      <Modal visible={open} animationType="slide" onRequestClose={close}>
        {/* Keep the list clear of notches. */}
        <SafeAreaView style={styles.sheet}>
          {/* The top bar. */}
          <View style={styles.sheetHeader}>
            {/* The list's title. */}
            <Text style={styles.sheetTitle} accessibilityRole="header">
              {label}
            </Text>
            {/* The close button. */}
            <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Close the list" style={styles.close}>
              {/* The close mark. */}
              <Ionicons name="close" size={26} color={colors.primary} />
            </Pressable>
          </View>
          {/* Show the search box only for long lists. */}
          {showSearch ? (
            // The search box.
            <View style={styles.searchBox}>
              {/* A magnifier. */}
              <Ionicons name="search-outline" size={20} color={colors.muted} />
              {/* The box to type in. */}
              <TextInput
                // The typed text.
                value={filter}
                // Update the text as it is typed.
                onChangeText={setFilter}
                // Faint hint text.
                placeholder="Type to find…"
                // The hint's colour.
                placeholderTextColor={colors.muted}
                // The spoken label.
                accessibilityLabel="Type to find an option"
                // Do not auto-correct the text.
                autoCorrect={false}
                // The style.
                style={styles.searchInput}
              />
            </View>
          ) : null}
          {/* The scrolling list of options. */}
          <FlatList
            // The options to show.
            data={shown}
            initialNumToRender={Math.max(shown.length, 1)} // these lists are short (at most about 30 names): draw them all
            // A unique key for each option.
            keyExtractor={(option) => String(option.value)}
            // Keep taps working while the keyboard is open.
            keyboardShouldPersistTaps="handled"
            // What to show when nothing matches.
            ListEmptyComponent={<Text style={styles.none}>Nothing matches. Try different letters.</Text>}
            // How to draw each option.
            renderItem={({ item: option }) => {
              // Is this the chosen option?
              const isSelected = option.value === value;
              // Return one tappable row.
              return (
                <Pressable
                  // Choose it when it is tapped.
                  onPress={() => choose(option)}
                  // Tell screen readers that this is a button.
                  accessibilityRole="button"
                  // The spoken label.
                  accessibilityLabel={option.label}
                  // Tell screen readers whether it is selected.
                  accessibilityState={{ selected: isSelected }}
                  // Highlight the chosen option.
                  style={[styles.option, isSelected && styles.optionSelected]}
                >
                  {/* The option's text. */}
                  <Text style={[styles.optionText, isSelected && styles.optionTextSelected]}>{option.label}</Text>
                  {/* A tick beside the chosen option. */}
                  {isSelected ? <Ionicons name="checkmark" size={22} color={colors.primary} /> : null}
                </Pressable>
              );
            }}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

// The field's styles.
const styles = StyleSheet.create({
  // wrap: space below the field.
  wrap: { marginBottom: spacing.lg },
  // label: the heading above the box.
  label: { ...typography.subheading, color: colors.text, marginBottom: spacing.xs },
  // box: the tappable box that shows the choice.
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.inputBorder,
    borderRadius: radius.md,
    minHeight: MIN_TOUCH + 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  // boxError: a thicker red border for errors.
  boxError: { borderColor: colors.error, borderWidth: 2 },
  // value: the chosen text fills the box.
  value: { ...typography.body, color: colors.text, flex: 1 },
  // placeholder: grey text when nothing is chosen.
  placeholder: { color: colors.muted },
  // error: small red text.
  error: { ...typography.small, color: colors.errorText, marginTop: spacing.xs },
  // helper: small grey text.
  helper: { ...typography.small, color: colors.muted, marginTop: spacing.xs },
  // sheet: the full-screen list's background.
  sheet: { flex: 1, backgroundColor: colors.background },
  // sheetHeader: the title and the close button in a row.
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.lg },
  // sheetTitle: the list's title.
  sheetTitle: { ...typography.title, color: colors.text, flex: 1 },
  // close: a large enough tap target.
  close: { minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  // searchBox: the framed search row.
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.inputBorder,
    borderRadius: radius.md,
    minHeight: MIN_TOUCH + 6,
  },
  // searchInput: the text typed into the search.
  searchInput: { ...typography.body, color: colors.text, flex: 1, paddingVertical: spacing.sm },
  // option: one row in the list.
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: MIN_TOUCH + 4,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.neutralTint,
    backgroundColor: colors.surface,
  },
  // optionSelected: pale purple for the chosen row.
  optionSelected: { backgroundColor: colors.primaryLight },
  // optionText: the row's text.
  optionText: { ...typography.body, color: colors.text, flex: 1, paddingVertical: spacing.sm },
  // optionTextSelected: bold purple text for the chosen row.
  optionTextSelected: { color: colors.primary, fontWeight: '700' },
  // none: the message shown when nothing matches.
  none: { ...typography.body, color: colors.muted, textAlign: 'center', padding: spacing.xl },
});
