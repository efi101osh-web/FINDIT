// Load React's state tool.
import { useState } from 'react';
// Load the basic building blocks.
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
// Load the icon set.
import { Ionicons } from '@expo/vector-icons';
// Load Expo's camera and gallery picker (it works inside Expo Go).
import * as ImagePicker from 'expo-image-picker';
// Load the shared button and message box.
import Button from './Button';
// Load the message box.
import Notice from './Notice';
// Load the function that sends a photo to the server.
import { uploadPhoto } from '../api/uploadApi';
// Load the helper that asks for a smaller copy of a photo.
import { resizedPhotoUrl } from '../utils/photos';
// Load the app's look.
import { colors, radius, spacing, typography } from '../theme';

// The most photos one report can have (the server enforces the same limit).
export const MAX_PHOTOS = 3;
// A good balance between a sharp photo and a small upload.
const PICK_OPTIONS = { mediaTypes: ['images'], quality: 0.6 };

/**
 * The photo part of the report form: take a photo or choose one, see it, remove it.
 * A photo is uploaded as soon as it is picked, so the form only keeps the stored address.
 */
export default function PhotoField({ photos, onChange }) {
  // True while a photo is being uploaded.
  const [busy, setBusy] = useState(false);
  // A message when something goes wrong.
  const [problem, setProblem] = useState(null);

  // Open the camera or the gallery, then upload what the person picked.
  async function pick(source) {
    // Clear the old message.
    setProblem(null);
    // Will hold what the picker returns.
    let result;
    // Try to open the camera or the gallery.
    try {
      // The camera asks permission first.
      if (source === 'camera') {
        // Ask the phone for permission to use the camera.
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        // The person said no: explain how to change that.
        if (!permission.granted) {
          // Show the explanation and stop.
          setProblem("FINDIT needs permission to use the camera. You can allow it in your phone's settings.");
          // Stop here.
          return;
        }
        // Open the camera.
        result = await ImagePicker.launchCameraAsync(PICK_OPTIONS);
      } else {
        // Open the gallery.
        result = await ImagePicker.launchImageLibraryAsync(PICK_OPTIONS);
      }
    } catch (error) {
      // The camera or gallery could not be opened.
      setProblem('Could not open the camera or the gallery.');
      // Stop here.
      return;
    }
    // The person closed the picker without choosing anything.
    if (result.canceled || !result.assets || result.assets.length === 0) return;

    // Show the busy state while uploading.
    setBusy(true);
    // Try to upload the photo.
    try {
      // Send the photo to the server and keep its stored address.
      const photo = await uploadPhoto(result.assets[0]);
      // Add it to the report's photos.
      onChange([...photos, photo]);
    } catch (failure) {
      // Show the server's reason, or a general one.
      setProblem(failure.message || 'The photo could not be uploaded. Please try again.');
    }
    // Upload finished.
    setBusy(false);
  }

  // Take one photo off the report (it stays stored, but is no longer attached).
  const remove = (photo) => onChange(photos.filter((item) => item.publicId !== photo.publicId));

  // Show the photos and the buttons.
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>Photos (optional)</Text>
      <Text style={styles.helper}>A clear photo makes it much easier to recognise the item.</Text>

      {/* The photos added so far, each with a remove button. */}
      {photos.length > 0 ? (
        <View style={styles.row}>
          {photos.map((photo, index) => (
            <View key={photo.publicId} style={styles.thumbBox}>
              <Image source={{ uri: resizedPhotoUrl(photo.url, 240) }} style={styles.thumb} accessible accessibilityLabel={`Photo ${index + 1}`} />
              <Pressable
                onPress={() => remove(photo)}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={`Remove photo ${index + 1}`}
                style={styles.remove}
              >
                <Ionicons name="close-circle" size={28} color={colors.errorText} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {/* Something went wrong. */}
      {problem ? <Notice tone="error" message={problem} /> : null}

      {/* The two ways to add a photo, until the limit is reached. */}
      {photos.length < MAX_PHOTOS ? (
        <View style={styles.buttons}>
          <Button title="Take photo" variant="secondary" onPress={() => pick('camera')} disabled={busy} />
          <Button title="Choose from gallery" variant="outline" onPress={() => pick('library')} disabled={busy} style={styles.second} />
        </View>
      ) : (
        <Text style={styles.helper}>You have added the most photos allowed ({MAX_PHOTOS}).</Text>
      )}
      {busy ? <Text style={styles.helper} accessibilityLiveRegion="polite">Uploading the photo…</Text> : null}
    </View>
  );
}

// How the photo field looks.
const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.lg },
  label: { ...typography.subheading, color: colors.text },
  helper: { ...typography.small, color: colors.muted, marginTop: spacing.xs, marginBottom: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginBottom: spacing.md },
  thumbBox: { width: 96, height: 96 },
  thumb: { width: 96, height: 96, borderRadius: radius.md, backgroundColor: colors.primaryLight },
  remove: { position: 'absolute', top: -10, right: -10, backgroundColor: colors.surface, borderRadius: 14 },
  buttons: { marginTop: spacing.xs },
  second: { marginTop: spacing.sm },
});
