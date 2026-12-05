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

// A real, valid 1 pixel PNG picture (69 bytes), used for the test upload.
const TINY_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64');

// Do the check and return the exit code (0 = fine, 1 = a problem).
// `config` and `fetchImpl` can be swapped by tests; `say` and `complain` are where the messages go.
async function checkPhotos({ config, fetchImpl = fetch, say = console.log, complain = console.error }) {
  // Photos are optional, so nothing set is not an error, but there is nothing to check.
  if (!config.cloudName) {
    // Say what to do.
    complain('The CLOUDINARY_ settings are not in backend/.env. Follow documentation/SETUP_GUIDE.md Part 10.');
    return 1;
  }

  // Tell the person what is happening, and which key is being used (only its last four characters).
  say(`Asking Cloudinary about the cloud "${config.cloudName}" (API key ending in ${String(config.cloudinaryApiKey || '').slice(-4)})...`);
  // Will hold Cloudinary's answer.
  let response;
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
    return 1;
  }

  // Wrong cloud name, key or secret.
  if (response.status === 401 || response.status === 403 || response.status === 404) {
    // Say what to check, without printing any secret.
    complain(`Cloudinary did not accept the settings (answer ${response.status}).`);
    complain('Check CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET on your Cloudinary dashboard.');
    return 1;
  }
  // Any other problem.
  if (!response.ok) {
    // Say what came back.
    complain(`Cloudinary answered with an unexpected status (${response.status}). Try again in a minute.`);
    return 1;
  }
  // The key and secret are accepted.
  say('The cloud name, key and secret are accepted.');

  // Now the question that matters: will Cloudinary really store a picture?
  say('Trying a real test upload of a 1 pixel picture...');
  try {
    // Send it through the same code the server uses for report photos (it prints Cloudinary's own reason if it refuses).
    const stored = await createImageService({ config, fetchImpl }).upload(TINY_PNG, 'image/png');
    // It worked.
    say(`Cloudinary stored the test picture (${stored.publicId}). Photo upload is ready.`);
    // Tell the person about the leftover.
    say('That 1 pixel picture is in your Cloudinary Media Library, in the folder findit/items. You can delete it there.');
    return 0;
  } catch (err) {
    // Cloudinary took the key but would not store the picture.
    complain('Cloudinary would NOT store a picture with these settings, so photo upload is NOT ready.');
    complain('Look for the line "Cloudinary refused the upload:" above: it is Cloudinary\'s own reason.');
    complain('If it says "missing permissions", this key may not be allowed to upload: on the Cloudinary dashboard (Settings, API Keys) use a key with upload permission, then update CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in backend/.env.');
    return 1;
  }
}

// Read the settings, run the check and set the exit code.
async function main() {
  // Will hold the settings.
  let config;
  try {
    // Read and check backend/.env.
    config = loadConfigFromProcess();
  } catch (err) {
    // A setting is wrong: say which.
    console.error(`Settings problem: ${err.message}`);
    // Point to the file to fix.
    console.error('Fix it in backend/.env (see backend/.env.example).');
    return 1;
  }
  // Run the check.
  return checkPhotos({ config });
}

// Only run when started with `npm run check:photos`, not when a test loads this file.
if (require.main === module) {
  // Run the check and set the exit code.
  main().then((code) => { process.exitCode = code; });
}

// Make the check available to tests.
module.exports = { checkPhotos, TINY_PNG };
