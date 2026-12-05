// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// `npm run check:photos` asks Cloudinary two things, using the three CLOUDINARY_ settings in backend/.env:
//   1. Does it accept the cloud name, key and secret? (a "ping", which uploads nothing)
//   2. Will it really STORE a picture? (one tiny test picture, sent the same way the server sends a report photo)
// The second question matters: a key can be accepted by the ping and still be refused when it tries to upload.
// It prints no secret.

// Load the settings the same way the server does.
const { loadConfigFromProcess } = require('../src/config/env');
// Load the photo service, so the test upload travels exactly the way a real photo does.
const { createImageService } = require('../src/services/imageService');
// Load Node's tool for making the signature Cloudinary asks for.
const crypto = require('crypto');

// A real, valid 1 pixel PNG picture (69 bytes), used for the test upload.
const TINY_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64');

// A second, simpler test upload with NO folder. It is only used when the normal upload was refused,
// to find out whether Cloudinary refuses the key itself or only the folder the server puts photos in.
// Returns { stored: true, publicId } or { stored: false, reason } (the reason is Cloudinary's own words).
async function tryUploadWithoutFolder({ config, fetchImpl }) {
  // Cloudinary wants the time in seconds.
  const timestamp = String(Math.floor(Date.now() / 1000));
  // Sign the only value we send besides the picture (the secret is mixed in but never sent).
  const signature = crypto.createHash('sha1').update(`timestamp=${timestamp}${config.cloudinaryApiSecret}`).digest('hex');
  // Build the form: the picture, who we are, when, and the proof.
  const form = new FormData();
  // The tiny test picture.
  form.append('file', new Blob([TINY_PNG], { type: 'image/png' }), 'photo');
  // The key (public; the secret is not sent).
  form.append('api_key', config.cloudinaryApiKey);
  // When we are sending it.
  form.append('timestamp', timestamp);
  // The proof that this is really us.
  form.append('signature', signature);
  // Try the upload.
  try {
    // Send it, but not wait forever.
    const response = await fetchImpl(`https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`, { method: 'POST', body: form, signal: AbortSignal.timeout(20000) });
    // Read the answer (null if it is not JSON).
    const result = await response.json().catch(() => null);
    // Stored: Cloudinary sent back the picture's id.
    if (response.ok && result && typeof result.public_id === 'string') return { stored: true, publicId: result.public_id };
    // Refused: keep Cloudinary's own reason (it never contains our secret).
    return { stored: false, reason: result && result.error ? result.error.message : `answer ${response.status}` };
  } catch (err) {
    // No internet or too slow.
    return { stored: false, reason: 'could not reach Cloudinary' };
  }
}

// Do the check and return the exit code (0 = fine, 1 = a problem).
// `config` and `fetchImpl` can be swapped by tests; `say` and `complain` are where the messages go.
async function checkPhotos({ config, fetchImpl = fetch, say = console.log, complain = console.error }) {
  // Photos are optional, so nothing set is not an error, but there is nothing to check.
  if (!config.cloudName) {
    // Say what to do.
    complain('The CLOUDINARY_ settings are not in backend/.env. Follow documentation/SETUP_GUIDE.md Part 10.');
    // Report failure.
    return 1;
  }

  // Tell the person what is happening, and which key is being used (only its last four characters).
  say(`Asking Cloudinary about the cloud "${config.cloudName}" (API key ending in ${String(config.cloudinaryApiKey || '').slice(-4)})...`);
  // Will hold Cloudinary's answer.
  let response;
  // Try to ask Cloudinary.
  try {
    // Cloudinary's "ping" answers "ok" only when the key and secret belong to this cloud.
    response = await fetchImpl(`https://api.cloudinary.com/v1_1/${config.cloudName}/ping`, {
      // The key and secret are sent the way the API asks (HTTP basic login).
      headers: { Authorization: `Basic ${Buffer.from(`${config.cloudinaryApiKey}:${config.cloudinaryApiSecret}`).toString('base64')}` },
      // Do not wait forever.
      signal: AbortSignal.timeout(15000),
    });
  } catch (err) {
    // No internet, or Cloudinary could not be reached.
    complain('Could not reach Cloudinary. Check your internet connection and try again.');
    // Report failure.
    return 1;
  }

  // Wrong cloud name, key or secret.
  if (response.status === 401 || response.status === 403 || response.status === 404) {
    // Say what to check, without printing any secret.
    complain(`Cloudinary did not accept the settings (answer ${response.status}).`);
    // Say where to look.
    complain('Check CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET on your Cloudinary dashboard.');
    // Report failure.
    return 1;
  }
  // Any other problem.
  if (!response.ok) {
    // Say what came back.
    complain(`Cloudinary answered with an unexpected status (${response.status}). Try again in a minute.`);
    // Report failure.
    return 1;
  }
  // The key and secret are accepted.
  say('The cloud name, key and secret are accepted.');

  // Now the question that matters: will Cloudinary really store a picture?
  say('Trying a real test upload of a 1 pixel picture...');
  // Try the real upload.
  try {
    // Send it through the same code the server uses for report photos (it prints Cloudinary's own reason if it refuses).
    const stored = await createImageService({ config, fetchImpl }).upload(TINY_PNG, 'image/png');
    // It worked.
    say(`Cloudinary stored the test picture (${stored.publicId}). Photo upload is ready.`);
    // Tell the person about the leftover.
    say('That 1 pixel picture is in your Cloudinary Media Library, in the folder findit/items. You can delete it there.');
    // Report success.
    return 0;
  } catch (err) {
    // Cloudinary took the key but would not store the picture.
    complain('Cloudinary would NOT store a picture with these settings, so photo upload is NOT ready.');
    // Point to Cloudinary's own reason.
    complain('Look for the line "Cloudinary refused the upload:" above: it is Cloudinary\'s own reason.');
    // Find out whether the folder or the key is the problem, by trying once with no folder.
    say('Trying once more with NO folder, to find out whether the key or the folder is refused...');
    // Send the folder-less test picture.
    const plain = await tryUploadWithoutFolder({ config, fetchImpl });
    // It worked without a folder: the key is allowed to upload, only the folder is refused.
    if (plain.stored) {
      // Explain what that means.
      complain(`A picture WITHOUT a folder was stored (${plain.publicId}). So this key CAN upload, and the problem is the folder findit/items.`);
      // Say what to do next.
      complain('The server always puts photos in that folder, so photos still fail. Report this result: the fix is in how the server names the folder.');
      // Tell the person about the leftover.
      complain('That 1 pixel picture is now in your Media Library (not in a folder). You can delete it.');
      // Report failure.
      return 1;
    }
    // Refused again: the key (or the account) is the problem.
    complain(`Refused without a folder too (${plain.reason}). So the folder is not the problem: Cloudinary does not let this key upload at all.`);
    // Say what to look at.
    // The usual cause, found on the owner's account: a key made later has a limited role with no right to upload.
    complain('If it says "missing permissions", the usual cause is this key\'s ROLE: only the key named Root always has full rights. On Cloudinary: Settings, API Keys, click the three dots next to this key, Assign Roles, tick Master Admin, save (Cloudinary emails you a code). Or put the Root key and its secret in backend/.env.');
    // The last resort.
    complain('If that does not help, contact Cloudinary support with the exact "missing permissions" message.');
    // Report failure.
    return 1;
  }
}

// Read the settings, run the check and set the exit code.
async function main() {
  // Will hold the settings.
  let config;
  // Try to read the settings.
  try {
    // Read and check backend/.env.
    config = loadConfigFromProcess();
  } catch (err) {
    // A setting is wrong: say which.
    console.error(`Settings problem: ${err.message}`);
    // Point to the file to fix.
    console.error('Fix it in backend/.env (see backend/.env.example).');
    // Report failure.
    return 1;
  }
  // Run the check.
  return checkPhotos({ config });
}

// Only run when started with `npm run check:photos`, not when a test loads this file.
if (require.main === module) {
  // Run the check and set the exit code.
  main().then((code) => {
    // Tell the computer whether the check passed (0) or failed.
    process.exitCode = code;
  });
}

// Make the check available to tests.
module.exports = { checkPhotos, TINY_PNG };
