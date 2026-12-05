// Load React Native's building blocks.
import { StyleSheet, Text, View } from 'react-native';
// Load the text box.
import TextField from './TextField';
// Load the full-screen pick-list.
import SelectField from './SelectField';
// Load the row of pills.
import ChoiceChips from './ChoiceChips';
// Load the date picker.
import DateField from './DateField';
// Load the yes/no switch.
import SwitchRow from './SwitchRow';
// Load the button.
import Button from './Button';
// Load the message box.
import Notice from './Notice';
// Load the photo picker.
import PhotoField from './PhotoField';
// Load the plain-English names.
import { CATEGORY_LABELS, COLOUR_LABELS, TIME_BAND_LABELS, labelFor } from '../utils/labels';
// Load the helper that finds the place-detail rule for a zone.
import { detailRule } from '../utils/place';
// Load the colours, sizes and text styles.
import { colors, spacing, typography } from '../theme';

// Turn a list of codes into pick-list options with readable labels.
const asOptions = (codes, labels) => (codes || []).map((code) => ({ value: code, label: labelFor(labels, code) }));

/**
 * The lost / found report form, used to create a report and to edit one.
 * It holds no data itself: the screen owns `values` and `errors` (see hooks/useReportForm).
 *   mode "create": the person can choose Lost or Found.
 *   mode "edit":   the type is fixed (the server never lets it change).
 */
export default function ReportForm({ mode = 'create', values, errors, setField, zones, options, onSubmit, submitting, problem, submitLabel }) {
  // True for a lost report, false for a found one.
  const lost = values.reportType === 'LOST';
  // The rule for the place detail of the chosen zone.
  const rule = detailRule(zones, values.generalLocation);
  // The zones as pick-list options.
  const zoneOptions = (zones || []).map((zone) => ({ value: zone.code, label: zone.label }));

  // Return the form.
  return (
    <View>
      {/* Only a new report lets the person choose lost or found. */}
      {mode === 'create' ? (
        // The lost-or-found choice.
        <ChoiceChips
          // The question above the pills.
          label="What happened?"
          // The chosen type.
          value={values.reportType}
          // Save the type when a pill is tapped.
          onChange={(type) => setField('reportType', type)}
          // The two choices.
          options={[
            // The lost choice.
            { value: 'LOST', label: 'I lost something' },
            // The found choice.
            { value: 'FOUND', label: 'I found something' },
          ]}
        />
      ) : null}

      {/* For found items, remind the person to hand them to the authorised office. */}
      {!lost ? <Notice message="Please hand found items to the authorised office. FINDIT never arranges private exchanges." /> : null}
      {/* Show a problem message from the server, if there is one. */}
      {problem ? <Notice tone="error" message={problem} /> : null}

      {/* Box for the item name. */}
      <TextField label="Item name" value={values.title} onChangeText={(text) => setField('title', text)} error={errors.title} placeholder="For example: Black wireless headphones" autoCapitalize="sentences" />
      {/* Pick-list for the category. */}
      <SelectField label="Category" value={values.category} options={asOptions(options && options.categories, CATEGORY_LABELS)} onChange={(code) => setField('category', code)} error={errors.category} />
      {/* Pick-list for the colour. */}
      <SelectField label="Colour" value={values.colour} options={asOptions(options && options.colours, COLOUR_LABELS)} onChange={(code) => setField('colour', code)} error={errors.colour} />
      {/* Photos: take one with the camera or choose from the gallery. */}
      <PhotoField photos={values.images || []} onChange={(list) => setField('images', list)} />
      {/* Box for the description (several lines). */}
      <TextField
        // The box's label.
        label="Description"
        // The current text.
        value={values.description}
        // Save the text as it is typed.
        onChangeText={(text) => setField('description', text)}
        // Show any error.
        error={errors.description}
        // A hint below the box.
        helper={'Describe it in general terms. Put marks only the owner would know in "Private details" below.'}
        // Allow several lines.
        multiline
        // Show four lines.
        numberOfLines={4}
        // Start the text at the top.
        textAlignVertical="top"
        // Give the box extra height.
        inputStyle={styles.multiline}
      />
      {/* Box for the optional brand. */}
      <TextField label="Brand (optional)" value={values.brand} onChangeText={(text) => setField('brand', text)} error={errors.brand} />

      {/* Pick-list for the area of campus. */}
      <SelectField
        // The question changes for lost and found items.
        label={lost ? 'Where do you think you lost it?' : 'Where did you find it?'}
        // The chosen zone.
        value={values.generalLocation}
        // The zones to choose from.
        options={zoneOptions}
        // Save the zone when one is chosen.
        onChange={(code) => setField('generalLocation', code)}
        // Show any error.
        error={errors.generalLocation}
        // A hint: places are only approximate.
        helper="It is only a hint, because items get moved."
        // Text shown before anything is chosen.
        placeholder="Choose the area"
      />
      {/* Some zones give a pick-list of exact places. */}
      {rule && rule.mode === 'LIST' ? (
        // A pick-list of exact places.
        <SelectField
          // Use the zone's own question as the label.
          label={rule.hint}
          // The chosen place, or nothing.
          value={values.locationDetail || null}
          // The places to choose from.
          options={rule.options.map((name) => ({ value: name, label: name }))}
          // Save the place when one is chosen.
          onChange={(name) => setField('locationDetail', name)}
          // Show any error.
          error={errors.locationDetail}
        />
      ) : null}
      {/* Other zones give a free-text box (required or optional). */}
      {rule && rule.mode !== 'LIST' ? (
        // A box for more detail about the place.
        <TextField
          // The label says whether it is required.
          label={rule.mode === 'REQUIRED_TEXT' ? 'More about the place' : 'More about the place (optional)'}
          // The current text.
          value={values.locationDetail}
          // Save the text as it is typed.
          onChangeText={(text) => setField('locationDetail', text)}
          // Show any error.
          error={errors.locationDetail}
          // A hint from the zone's rule.
          helper={rule.hint}
        />
      ) : null}

      {/* The date picker. */}
      <DateField label={lost ? 'When did you lose it?' : 'When did you find it?'} value={values.dateOccurred} onChange={(date) => setField('dateOccurred', date)} error={errors.dateOccurred} />
      {/* The optional time-of-day choice. */}
      <ChoiceChips label="Time of day (optional)" value={values.approximateTime} onChange={(band) => setField('approximateTime', band)} options={asOptions(options && options.timeBands, TIME_BAND_LABELS)} />

      {/* A framed box for the private fields. */}
      <View style={styles.privateBox}>
        {/* The box's title. */}
        <Text style={styles.privateTitle}>Private</Text>
        {/* A note that only the owner and administrators can see these fields. */}
        <Text style={styles.privateNote}>Only you and administrators can see these. They are never shown to other people or found by search.</Text>
        {/* Box for the private details (several lines). */}
        <TextField
          // The box's label.
          label="Private details (optional)"
          // The current text.
          value={values.privateDetails}
          // Save the text as it is typed.
          onChangeText={(text) => setField('privateDetails', text)}
          // Show any error.
          error={errors.privateDetails}
          // A hint below the box.
          helper="Marks, contents or anything only the real owner would know."
          // Allow several lines.
          multiline
          // Show three lines.
          numberOfLines={3}
          // Start the text at the top.
          textAlignVertical="top"
          // Give the box extra height.
          inputStyle={styles.multiline}
        />
        {/* Found reports also ask about handing the item in, and where it is kept. */}
        {!lost ? (
          // Group the two rows without an extra box.
          <>
            {/* Switch: the item was handed to an authorised office. */}
            <SwitchRow label="I handed it to an authorised office" value={Boolean(values.handedToOffice)} onValueChange={(on) => setField('handedToOffice', on)} />
            {/* Box: where the item is kept. */}
            <TextField label="Where is it kept? (optional)" value={values.privateStorageLocation} onChangeText={(text) => setField('privateStorageLocation', text)} error={errors.privateStorageLocation} />
          </>
        ) : null}
      </View>

      {/* The submit button; its label depends on the mode. */}
      <Button title={submitLabel || (mode === 'edit' ? 'Save changes' : 'Submit report')} onPress={onSubmit} loading={submitting} />
    </View>
  );
}

// The form's styles.
const styles = StyleSheet.create({
  // multiline: extra height for the long-text boxes.
  multiline: { minHeight: 96, paddingTop: spacing.sm },
  // white, not light purple: grey helper text on light purple is below the readable contrast (ARCHITECTURE.md section 12)
  privateBox: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.primary, borderRadius: 16, padding: spacing.lg, marginBottom: spacing.xl },
  // privateTitle: the heading of the private box.
  privateTitle: { ...typography.heading, color: colors.text },
  // privateNote: the explanation under the heading.
  privateNote: { ...typography.small, color: colors.text, marginTop: spacing.xs, marginBottom: spacing.lg },
});
