// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Tests for the photo service on its own (no database needed): file checks, the Cloudinary request, and address checks.

// Load the pieces under test.
const { createImageService, detectImageType } = require('../src/services/imageService');
// Load the test settings.
const { makeTestConfig } = require('./helpers/testConfig');
// Load the pretend photos and pretend Cloudinary.
const { CLOUDINARY_ENV, jpegBytes, pngBytes, webpBytes, makeFakeCloudinary, expectedSignature, ownPhoto } = require('./helpers/photos');

// Build a photo service with Cloudinary switched on and a pretend internet.
const serviceWith = (behaviour) => {
  // The pretend Cloudinary.
  const fake = makeFakeCloudinary({ behaviour });
  // The service that talks to it.
  const service = createImageService({ config: makeTestConfig(CLOUDINARY_ENV), fetchImpl: fake.fetchImpl });
  // Hand back both.
  return { service, fake };
};

// Checking that a file really is a photo.
describe('detectImageType', () => {
  // The three accepted kinds are recognised from their first bytes.
  test('recognises JPEG, PNG and WebP from the first bytes', () => {
    expect(detectImageType(jpegBytes())).toBe('image/jpeg');
    expect(detectImageType(pngBytes())).toBe('image/png');
    expect(detectImageType(webpBytes())).toBe('image/webp');
  });

  // Anything else is refused, whatever its name says.
  test('refuses text, a GIF, an empty file and a file that is too short', () => {
    expect(detectImageType(Buffer.from('<?php echo 1; ?> this is not a photo'))).toBeNull();
    expect(detectImageType(Buffer.from('GIF89a' + 'x'.repeat(20)))).toBeNull();
    expect(detectImageType(Buffer.alloc(0))).toBeNull();
    expect(detectImageType(Buffer.from([0xff, 0xd8, 0xff]))).toBeNull();
    expect(detectImageType(null)).toBeNull();
  });
});

// Sending a photo to Cloudinary.
describe('upload', () => {
  // The request must carry the key, a fresh time, the folder and a correct signature, and never the secret itself.
  test('sends a signed request to Cloudinary and returns where the photo is stored', async () => {
    const { service, fake } = serviceWith('ok');
    const result = await service.upload(jpegBytes(100), 'image/jpeg');
    expect(result).toEqual({
      url: 'https://res.cloudinary.com/demo-cloud/image/upload/v1700000000/findit/items/p1.jpg',
      publicId: 'findit/items/p1',
      width: 800,
      height: 600,
    });
    const call = fake.calls[0];
    expect(call.url).toBe('https://api.cloudinary.com/v1_1/demo-cloud/image/upload');
    expect(call.apiKey).toBe(CLOUDINARY_ENV.CLOUDINARY_API_KEY);
    expect(call.folder).toBe('findit/items');
    expect(call.fileSize).toBe(104);
    expect(call.fileType).toBe('image/jpeg');
    expect(Math.abs(Number(call.timestamp) - Date.now() / 1000)).toBeLessThan(5);
    expect(call.signature).toBe(expectedSignature('findit/items', call.timestamp));
    expect(JSON.stringify(call)).not.toContain(CLOUDINARY_ENV.CLOUDINARY_API_SECRET);
  });

  // When Cloudinary is down or says no, the app gets a plain 502 with no Cloudinary detail.
  test.each(['network', 'refuse', 'garbage'])('a failing Cloudinary (%s) becomes a plain UPLOAD_FAILED error', async (behaviour) => {
    const { service } = serviceWith(behaviour);
    await expect(service.upload(jpegBytes(), 'image/jpeg')).rejects.toMatchObject({ status: 502, code: 'UPLOAD_FAILED', message: 'The photo could not be saved. Please try again.' });
  });

  // The server window says why a photo could not reach Cloudinary (found when the owner's upload failed with no explanation).
  test('writes the reason in the server window when Cloudinary cannot be reached, and when it refuses', async () => {
    // Watch what is written to the server window.
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    // The same settings but not in test mode (the key and secret are hidden properties, so a plain copy would lose them).
    const outsideTests = () => Object.create(makeTestConfig(CLOUDINARY_ENV), { isTest: { value: false } });
    try {
      // A service that is not in test mode, so it writes messages.
      const noInternet = Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } });
      const service = createImageService({ config: outsideTests(), fetchImpl: async () => { throw noInternet; } });
      await expect(service.upload(jpegBytes(), 'image/jpeg')).rejects.toMatchObject({ code: 'UPLOAD_FAILED' });
      // The short reason is there, and the secret is not.
      expect(warn).toHaveBeenCalledWith('Could not reach Cloudinary:', 'ENOTFOUND');
      expect(JSON.stringify(warn.mock.calls)).not.toContain(CLOUDINARY_ENV.CLOUDINARY_API_SECRET);
      // A refusal writes Cloudinary's own reason.
      warn.mockClear();
      const refusing = createImageService({ config: outsideTests(), fetchImpl: async () => ({ ok: false, status: 401, json: async () => ({ error: { message: 'Invalid Signature' } }) }) });
      await expect(refusing.upload(jpegBytes(), 'image/jpeg')).rejects.toMatchObject({ code: 'UPLOAD_FAILED' });
      expect(warn).toHaveBeenCalledWith('Cloudinary refused the upload:', 'Invalid Signature');
    } finally {
      warn.mockRestore();
    }
  });

  // Without the three settings, photos are off.
  test('says photos are unavailable when Cloudinary is not set up', async () => {
    const service = createImageService({ config: makeTestConfig() });
    expect(service.enabled).toBe(false);
    await expect(service.upload(jpegBytes(), 'image/jpeg')).rejects.toMatchObject({ status: 503, code: 'UPLOADS_UNAVAILABLE' });
  });
});

// Checking the photo addresses that arrive with a report.
describe('checkOwnImages', () => {
  // Our own photos pass.
  test('accepts photos from our own Cloudinary account', () => {
    const { service } = serviceWith('ok');
    expect(() => service.checkOwnImages([ownPhoto(1), ownPhoto(2)])).not.toThrow();
    expect(() => service.checkOwnImages([])).not.toThrow();
    expect(() => service.checkOwnImages(undefined)).not.toThrow();
  });

  // Anything that is not clearly ours is refused, and the error names the photo.
  test.each([
    ['another Cloudinary account', { url: 'https://res.cloudinary.com/other-cloud/image/upload/v1/findit/items/p1.jpg', publicId: 'findit/items/p1' }],
    ['another website', { url: 'https://evil.example.com/image/upload/findit/items/p1.jpg', publicId: 'findit/items/p1' }],
    ['a plain http address', { url: 'http://res.cloudinary.com/demo-cloud/image/upload/v1/findit/items/p1.jpg', publicId: 'findit/items/p1' }],
    ['a photo outside our folder', { url: 'https://res.cloudinary.com/demo-cloud/image/upload/v1/other/p1.jpg', publicId: 'other/p1' }],
    ['an id that does not match the address', { url: 'https://res.cloudinary.com/demo-cloud/image/upload/v1/findit/items/p1.jpg', publicId: 'findit/items/p2' }],
  ])('refuses %s', (label, photo) => {
    const { service } = serviceWith('ok');
    expect(() => service.checkOwnImages([ownPhoto(3), photo])).toThrow(expect.objectContaining({ status: 400, code: 'VALIDATION_ERROR', details: [expect.objectContaining({ field: 'images.1.url' })] }));
  });

  // With photos switched off, no address can be ours.
  test('refuses every photo when Cloudinary is not set up', () => {
    const service = createImageService({ config: makeTestConfig() });
    expect(() => service.checkOwnImages([ownPhoto()])).toThrow(expect.objectContaining({ status: 400 }));
  });
});
