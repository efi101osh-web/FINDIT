// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// `npm run check:photos` asks Cloudinary whether the three CLOUDINARY_ settings in backend/.env
// are correct, without uploading anything. It prints no secret.

// Load the settings the same way the server does.
const { loadConfigFromProcess } = require('../src/config/env');

// Do the check and return the exit code (0 = fine, 1 = a problem).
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
  // Photos are optional, so nothing set is not an error, but there is nothing to check.
  if (!config.cloudName) {
    // Say what to do.
    console.error('The CLOUDINARY_ settings are not in backend/.env. Follow documentation/SETUP_GUIDE.md Part 10.');
    return 1;
  }

  // Tell the person what is happening.
  console.log(`Asking Cloudinary about the cloud "${config.cloudName}"...`);
  // Will hold Cloudinary's answer.
  let response;
  try {
    // Cloudinary's "ping" answers "ok" only when the key and secret belong to this cloud.
    response = await fetch(`https://api.cloudinary.com/v1_1/${config.cloudName}/ping`, {
      // The key and secret are sent the way the API asks (HTTP basic login).
      headers: { Authorization: `Basic ${Buffer.from(`${config.cloudinaryApiKey}:${config.cloudinaryApiSecret}`).toString('base64')}` },
      // Do not wait forever.
      signal: AbortSignal.timeout(15000),
    });
  } catch (err) {
    // No internet, or Cloudinary could not be reached.
    console.error('Could not reach Cloudinary. Check your internet connection and try again.');
    return 1;
  }

  // Wrong cloud name, key or secret.
  if (response.status === 401 || response.status === 403 || response.status === 404) {
    // Say what to check, without printing any secret.
    console.error(`Cloudinary did not accept the settings (answer ${response.status}).`);
    console.error('Check CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET on your Cloudinary dashboard.');
    return 1;
  }
  // Any other problem.
  if (!response.ok) {
    // Say what came back.
    console.error(`Cloudinary answered with an unexpected status (${response.status}). Try again in a minute.`);
    return 1;
  }
  // Everything is fine.
  console.log('Cloudinary accepted the settings. Photo upload is ready.');
  return 0;
}

// Run the check and set the exit code.
main().then((code) => { process.exitCode = code; });
