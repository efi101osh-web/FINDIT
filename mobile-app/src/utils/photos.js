/**
 * Ask Cloudinary for a smaller copy of a photo by adding a size to its web address,
 * so thumbnails and the details screen load quickly instead of downloading the full photo.
 * Addresses that are not Cloudinary ones are returned unchanged.
 */
export function resizedPhotoUrl(url, width) {
  // Nothing to resize.
  if (!url) return url;
  // Only Cloudinary addresses contain this part; anything else is left alone.
  return url.replace('/image/upload/', `/image/upload/w_${width},c_limit,q_auto,f_auto/`);
}
