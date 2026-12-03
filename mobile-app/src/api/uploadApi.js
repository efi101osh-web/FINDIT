// Load the web version check, because browsers need the photo sent differently from phones.
import { Platform } from 'react-native';
// Load the shortcut that sends a form with a file.
import { postForm } from './client';

/**
 * Send one photo (as picked from the camera or gallery) to the server, which stores it in Cloudinary.
 * Returns { url, publicId } to attach to a report.
 */
export async function uploadPhoto(asset) {
  // The form the server expects: a file called "image" and what it is for.
  const form = new FormData();
  // Tell the server these photos are for a report.
  form.append('purpose', 'ITEM');
  // A name and a type for the file, with safe fallbacks.
  const name = asset.fileName || 'photo.jpg';
  // The picker usually tells us the type; JPEG is the usual case.
  const type = asset.mimeType || 'image/jpeg';
  // In a web browser the file must be a real Blob; on a phone the picker's address works directly.
  if (Platform.OS === 'web') {
    // Fetch the picked file's address to get its bytes.
    const blob = await (await fetch(asset.uri)).blob();
    // Add the file.
    form.append('image', blob, name);
  } else {
    // On a phone, React Native reads the file from its address.
    form.append('image', { uri: asset.uri, name, type });
  }
  // Send it and keep only what a report needs.
  const { data } = await postForm('/uploads/images', form);
  // The address and the id of the stored photo.
  return { url: data.url, publicId: data.publicId };
}
