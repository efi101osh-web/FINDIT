// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Everything about photos: checking a file really is a photo, sending it to Cloudinary
// (the free service that stores our photos), and checking the photo addresses that come
// back from the app. Cloudinary's key and secret live only here, on the server.

// Load Node's built-in tool for making the signature Cloudinary asks for.
const crypto = require('crypto');
// Load the standard error type.
const ApiError = require('../utils/ApiError');

// The biggest photo we accept: 5 MB.
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
// The Cloudinary folder every report photo goes into.
const ITEM_FOLDER = 'findit/items';
// How long to wait for Cloudinary before giving up, in milliseconds.
const CLOUDINARY_TIMEOUT_MS = 20000;

/**
 * Look at the first bytes of a file to see what it really is. The file's name and the
 * type the phone claims can both be faked, the first bytes cannot. Returns the type,
 * or null if it is not a JPEG, PNG or WebP photo.
 */
function detectImageType(buffer) {
  // Too short to be a photo.
  if (!buffer || buffer.length < 12) return null;
  // A JPEG always starts with FF D8 FF.
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  // A PNG always starts with the same eight bytes.
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  // A WebP is the word RIFF, four size bytes, then the word WEBP.
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  // Anything else is not accepted.
  return null;
}

/** Make the signature Cloudinary needs to trust that the upload comes from us. */
function sign(params, apiSecret) {
  // Sort the values by name, join them like "folder=x&timestamp=1", add the secret, and hash it.
  const text = Object.keys(params).sort().map((key) => `${key}=${params[key]}`).join('&');
  // SHA-1 is what Cloudinary's API asks for.
  return crypto.createHash('sha1').update(text + apiSecret).digest('hex');
}

/**
 * Builds the photo service. `fetchImpl` is the function that talks to the internet;
 * tests pass a pretend one so no real upload ever happens.
 */
function createImageService({ config, fetchImpl = fetch }) {
  // Photos work only when all three Cloudinary settings were given.
  const enabled = Boolean(config.cloudName && config.cloudinaryApiKey && config.cloudinaryApiSecret);
  // The start of every photo address that belongs to our Cloudinary account.
  const addressStart = `https://res.cloudinary.com/${config.cloudName}/image/upload/`;

  // Send one photo to Cloudinary and return where it is stored.
  async function upload(buffer, mimeType) {
    // The server was started without Cloudinary settings.
    if (!enabled) throw ApiError.uploadUnavailable();
    // Cloudinary wants the time in seconds.
    const timestamp = String(Math.floor(Date.now() / 1000));
    // Sign the values we are sending.
    const signature = sign({ folder: ITEM_FOLDER, timestamp }, config.cloudinaryApiSecret);
    // Build the form that Cloudinary expects.
    const form = new FormData();
    // The photo itself.
    form.append('file', new Blob([buffer], { type: mimeType }), 'photo');
    // Who we are (the key is public; the secret is only used for the signature).
    form.append('api_key', config.cloudinaryApiKey);
    // When we are sending it.
    form.append('timestamp', timestamp);
    // Where to put it.
    form.append('folder', ITEM_FOLDER);
    // The proof that this is really us.
    form.append('signature', signature);

    // Hold Cloudinary's answer.
    let response;
    // Hold what the answer says.
    let result;
    // Try to send the photo.
    try {
      // Send the photo, but not wait forever.
      response = await fetchImpl(`https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(CLOUDINARY_TIMEOUT_MS),
      });
      // Read the answer (null if it is not JSON).
      result = await response.json().catch(() => null);
    } catch (error) {
      // No internet, or Cloudinary was too slow: say which in the server window (the reason is a short code, never our secret).
      if (!config.isTest) console.warn('Could not reach Cloudinary:', (error && error.cause && error.cause.code) || (error && error.name) || 'unknown problem');
      // The app only gets a plain message.
      throw ApiError.uploadFailed();
    }
    // Cloudinary said no, or did not send the address we need.
    if (!response.ok || !result || typeof result.secure_url !== 'string' || typeof result.public_id !== 'string') {
      // Show Cloudinary's own reason in the server window (it never contains our secret).
      if (!config.isTest) console.warn('Cloudinary refused the upload:', result && result.error ? result.error.message : response.status);
      // The app only gets a plain message.
      throw ApiError.uploadFailed();
    }
    // Hand back where the photo now lives.
    return { url: result.secure_url, publicId: result.public_id, width: result.width, height: result.height };
  }

  // Check the photo addresses a report is being saved with: they must be our own photos.
  function checkOwnImages(images) {
    // Nothing to check.
    if (!images || images.length === 0) return;
    // Without Cloudinary no address can be ours.
    if (!enabled) throw ApiError.validation([{ field: 'images', message: 'Photos are not available on this server.' }]);
    // Look at each photo in turn.
    images.forEach((image, index) => {
      // The address must start with our Cloudinary account, and end with the photo's own id.
      const ours =
        image.url.startsWith(addressStart) &&
        image.publicId.startsWith(`${ITEM_FOLDER}/`) &&
        (image.url.endsWith(`/${image.publicId}`) || image.url.includes(`/${image.publicId}.`));
      // Someone is trying to attach a picture from somewhere else.
      if (!ours) throw ApiError.validation([{ field: `images.${index}.url`, message: 'This photo was not uploaded through FINDIT.' }]);
    });
  }

  // What the rest of the server can use.
  return { enabled, upload, checkOwnImages };
}

// Share the service and the few constants the upload route needs.
module.exports = { createImageService, detectImageType, MAX_IMAGE_BYTES };
