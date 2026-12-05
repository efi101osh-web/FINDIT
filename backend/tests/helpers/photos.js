// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Pretend photos and a pretend Cloudinary for the tests, so nothing real is ever uploaded.

// Load Node's tool for making the signature, to check ours independently.
const crypto = require('crypto');

// The Cloudinary details used in tests (not real).
const CLOUD = 'demo-cloud';
// The settings that switch photos on in a test app.
const CLOUDINARY_ENV = { CLOUDINARY_CLOUD_NAME: CLOUD, CLOUDINARY_API_KEY: '111222333444', CLOUDINARY_API_SECRET: 'test-only-cloudinary-secret' };

// A few bytes that start like a real JPEG, followed by filler.
const jpegBytes = (size = 64) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(size)]);
// The same for PNG.
const pngBytes = () => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
// The same for WebP: RIFF, four size bytes, WEBP.
const webpBytes = () => Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(32)]);

/**
 * A pretend `fetch` that behaves like Cloudinary's upload address. It remembers what it was sent
 * (`calls`) and answers with a made-up photo address. `behaviour` lets a test make it misbehave.
 */
function makeFakeCloudinary({ behaviour = 'ok' } = {}) {
  // Every upload the server sent, as plain values.
  const calls = [];
  // The pretend fetch.
  async function fetchImpl(url, init) {
    // Read the form the server sent.
    const form = init.body;
    // Remember the interesting parts.
    calls.push({
      url,
      apiKey: form.get('api_key'),
      timestamp: form.get('timestamp'),
      folder: form.get('folder'),
      signature: form.get('signature'),
      fileSize: form.get('file').size,
      fileType: form.get('file').type,
    });
    // Pretend the internet is down.
    if (behaviour === 'network') throw new Error('getaddrinfo ENOTFOUND api.cloudinary.com');
    // Pretend Cloudinary refused.
    if (behaviour === 'refuse') return { ok: false, status: 401, json: async () => ({ error: { message: 'Invalid api_key 111222333444' } }) };
    // Pretend Cloudinary sent something that is not JSON.
    if (behaviour === 'garbage') return { ok: true, status: 200, json: async () => {
      // Pretend the reply cannot be read.
      throw new Error('not json');
    } };
    // A new made-up photo each time.
    const id = `p${calls.length}`;
    // Answer the way Cloudinary does.
    return {
      ok: true,
      status: 200,
      json: async () => ({
        secure_url: `https://res.cloudinary.com/${CLOUD}/image/upload/v1700000000/findit/items/${id}.jpg`,
        public_id: `findit/items/${id}`,
        width: 800,
        height: 600,
      }),
    };
  }
  // Hand back the pretend fetch and its record.
  return { fetchImpl, calls };
}

// The signature Cloudinary should be sent for a folder and time, worked out independently of the server's code.
const expectedSignature = (folder, timestamp) =>
  crypto.createHash('sha1').update(`folder=${folder}&timestamp=${timestamp}${CLOUDINARY_ENV.CLOUDINARY_API_SECRET}`).digest('hex');

// A photo record as the app would attach it after an upload.
const ownPhoto = (n = 1) => ({
  url: `https://res.cloudinary.com/${CLOUD}/image/upload/v1700000000/findit/items/p${n}.jpg`,
  publicId: `findit/items/p${n}`,
});

// Share everything the tests need.
module.exports = { CLOUD, CLOUDINARY_ENV, jpegBytes, pngBytes, webpBytes, makeFakeCloudinary, expectedSignature, ownPhoto };
