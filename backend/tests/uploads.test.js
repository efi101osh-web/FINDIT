// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Tests for photos with the real routes and a real database: the upload route, and reports that carry photos.
// A pretend Cloudinary is used, so nothing is really uploaded.

// Load the tool that sends test requests to the app.
const request = require('supertest');
// Load the test app builder.
const { makeTestApp } = require('./helpers/testConfig');
// Load the database helpers for tests that need MongoDB.
const { describeWithDatabase, connectTestDatabase, cleanUpTestDatabase } = require('./helpers/database');
// Load the sign-up helper.
const { registerViaApi } = require('./helpers/users');
// Load the report helpers.
const { validLost, validFound, createItem, call } = require('./helpers/items');
// Load the pretend photos and pretend Cloudinary.
const { CLOUDINARY_ENV, jpegBytes, pngBytes, webpBytes, makeFakeCloudinary, ownPhoto } = require('./helpers/photos');

// The upload address.
const UPLOAD = '/api/v1/uploads/images';
// Send a file to the upload route as a logged-in person.
const upload = (app, token, { bytes = jpegBytes(), filename = 'photo.jpg', contentType = 'image/jpeg', purpose = 'ITEM', field = 'image' } = {}) => {
  // Start the request.
  const req = request(app).post(UPLOAD);
  // Log in, unless this test wants to be logged out.
  if (token) req.set('Authorization', `Bearer ${token}`);
  // Add the text field.
  if (purpose !== null) req.field('purpose', purpose);
  // Add the file, unless this test sends none.
  if (bytes !== null) req.attach(field, bytes, { filename, contentType });
  // Hand the request back so the test can await it.
  return req;
};

// All of these need the database, because the upload route checks who is logged in.
describeWithDatabase('photos', () => {
  // The app with photos switched on and a pretend Cloudinary.
  const cloudinary = makeFakeCloudinary();
  const app = makeTestApp(CLOUDINARY_ENV, { fetchImpl: cloudinary.fetchImpl });
  // The same app without Cloudinary settings.
  const appWithoutPhotos = makeTestApp();
  // Two people.
  let alice;
  let bob;

  // Connect and make two people before the tests.
  beforeAll(async () => {
    await connectTestDatabase();
    alice = await registerViaApi(app);
    bob = await registerViaApi(app);
  });
  // Clean up afterwards.
  afterAll(cleanUpTestDatabase);

  // The upload route.
  describe('POST /uploads/images', () => {
    // The normal case, for each accepted type.
    test.each([
      ['a JPEG', jpegBytes(), 'photo.jpg', 'image/jpeg'],
      ['a PNG', pngBytes(), 'photo.png', 'image/png'],
      ['a WebP', webpBytes(), 'photo.webp', 'image/webp'],
    ])('accepts %s and returns where it is stored', async (label, bytes, filename, contentType) => {
      const res = await upload(app, alice.token, { bytes, filename, contentType });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toEqual({
        url: expect.stringMatching(/^https:\/\/res\.cloudinary\.com\/demo-cloud\/image\/upload\/.+\/findit\/items\/p\d+\.jpg$/),
        publicId: expect.stringMatching(/^findit\/items\/p\d+$/),
        width: 800,
        height: 600,
      });
    });

    // Only logged-in people may upload.
    test('refuses someone who is not logged in', async () => {
      const res = await upload(app, null);
      expect(res.status).toBe(401);
    });

    // A file bigger than 5 MB is refused before anything is sent on.
    test('refuses a photo over 5 MB with 413 and sends nothing to Cloudinary', async () => {
      const before = cloudinary.calls.length;
      const res = await upload(app, alice.token, { bytes: jpegBytes(5 * 1024 * 1024 + 10) });
      expect(res.status).toBe(413);
      expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
      expect(cloudinary.calls.length).toBe(before);
    });

    // A text file named .jpg is not a photo, whatever it claims to be.
    test('refuses a file that only pretends to be a photo with 415', async () => {
      const before = cloudinary.calls.length;
      const res = await upload(app, alice.token, { bytes: Buffer.from('this is just text, not a photo at all'), filename: 'photo.jpg', contentType: 'image/jpeg' });
      expect(res.status).toBe(415);
      expect(res.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
      expect(cloudinary.calls.length).toBe(before);
    });

    // Missing or wrong pieces are a 400 that names the field.
    test('refuses a missing photo, a wrong purpose and a wrongly named file field', async () => {
      const none = await upload(app, alice.token, { bytes: null });
      expect(none.status).toBe(400);
      expect(none.body.error.details[0].field).toBe('image');
      const purpose = await upload(app, alice.token, { purpose: 'PROFILE' });
      expect(purpose.status).toBe(400);
      expect(purpose.body.error.details[0].field).toBe('purpose');
      const noPurpose = await upload(app, alice.token, { purpose: null });
      expect(noPurpose.status).toBe(400);
      const wrongField = await upload(app, alice.token, { field: 'photo' });
      expect(wrongField.status).toBe(400);
    });

    // Cloudinary failing must not leak its details.
    test('turns a Cloudinary failure into a plain 502', async () => {
      const broken = makeFakeCloudinary({ behaviour: 'refuse' });
      const brokenApp = makeTestApp(CLOUDINARY_ENV, { fetchImpl: broken.fetchImpl });
      const res = await upload(brokenApp, alice.token);
      expect(res.status).toBe(502);
      expect(res.body.error).toEqual({ code: 'UPLOAD_FAILED', message: 'The photo could not be saved. Please try again.' });
      expect(JSON.stringify(res.body)).not.toContain('api_key');
    });

    // Photos switched off.
    test('says 503 when the server has no Cloudinary settings', async () => {
      const res = await upload(appWithoutPhotos, alice.token);
      expect(res.status).toBe(503);
      expect(res.body.error.code).toBe('UPLOADS_UNAVAILABLE');
    });

    // The limit is per person.
    test('limits each person to a number of uploads per hour', async () => {
      const limited = makeTestApp(CLOUDINARY_ENV, { fetchImpl: makeFakeCloudinary().fetchImpl, rateLimits: { globalMax: 1000000, loginFailuresMax: 1000000, registerMax: 1000000, uploadMax: 2 } });
      expect((await upload(limited, alice.token)).status).toBe(201);
      expect((await upload(limited, alice.token)).status).toBe(201);
      expect((await upload(limited, alice.token)).status).toBe(429);
      expect((await upload(limited, bob.token)).status).toBe(201);
    });
  });

  // Reports that carry photos.
  describe('reports with photos', () => {
    // Make a report with the given photos.
    const withPhotos = (photos, body = validLost()) => createItem(app, alice.token, { ...body, images: photos });

    // A report keeps its photos, and the list shows a small copy of the first one.
    test('a report is saved with its photos, and the list card shows a small copy of the first', async () => {
      const res = await withPhotos([ownPhoto(1), ownPhoto(2)]);
      expect(res.status).toBe(201);
      expect(res.body.data.item.images).toEqual([ownPhoto(1), ownPhoto(2)]);
      expect(res.body.data.item.image).toEqual({ url: 'https://res.cloudinary.com/demo-cloud/image/upload/w_480,c_limit,q_auto,f_auto/v1700000000/findit/items/p1.jpg' });
      const listed = await call(app, 'get', '/items/mine', alice.token);
      const card = listed.body.data.find((c) => c.id === res.body.data.item.id);
      expect(card.image.url).toContain('w_480');
      expect(card).not.toHaveProperty('images');
    });

    // Other people see the photos on a public report too.
    test('other people see the photos, and the private fields stay hidden', async () => {
      const made = await withPhotos([ownPhoto(1)]);
      const seen = await call(app, 'get', `/items/${made.body.data.item.id}`, bob.token);
      expect(seen.body.data.item.images).toEqual([ownPhoto(1)]);
      expect(seen.body.data.item).not.toHaveProperty('privateDetails');
    });

    // A report without photos still works exactly as before.
    test('a report without photos has an empty list and no card image', async () => {
      const res = await createItem(app, alice.token, validFound());
      expect(res.status).toBe(201);
      expect(res.body.data.item.images).toEqual([]);
      expect(res.body.data.item.image).toBeNull();
    });

    // Pictures from anywhere else cannot be attached.
    test('refuses photos that were not uploaded through FINDIT', async () => {
      const res = await withPhotos([{ url: 'https://example.com/cat.jpg', publicId: 'findit/items/cat' }]);
      expect(res.status).toBe(400);
      expect(res.body.error.details[0].field).toBe('images.0.url');
    });

    // The limit is three photos.
    test('refuses more than three photos and badly shaped photo lists', async () => {
      expect((await withPhotos([ownPhoto(1), ownPhoto(2), ownPhoto(3), ownPhoto(4)])).status).toBe(400);
      expect((await withPhotos('not a list')).status).toBe(400);
      expect((await withPhotos([{ url: 'https://res.cloudinary.com/demo-cloud/image/upload/x.jpg' }])).status).toBe(400);
      expect((await withPhotos([{ ...ownPhoto(1), extra: 'x' }])).status).toBe(400);
    });

    // Without Cloudinary no photo can be attached.
    test('refuses any photo when the server has no Cloudinary settings', async () => {
      const res = await createItem(appWithoutPhotos, alice.token, { ...validLost(), images: [ownPhoto(1)] });
      expect(res.status).toBe(400);
      expect(res.body.error.details[0].field).toBe('images');
    });

    // Editing: replace, keep, and remove.
    test('the owner can replace the photos, leave them alone, or remove them all', async () => {
      const made = (await withPhotos([ownPhoto(1)])).body.data.item;
      const edit = (body, token = alice.token) => call(app, 'patch', `/items/${made.id}`, token).send(body);
      const renamed = await edit({ title: 'Black headphones again' });
      expect(renamed.body.data.item.images).toEqual([ownPhoto(1)]);
      const replaced = await edit({ images: [ownPhoto(7), ownPhoto(8)] });
      expect(replaced.body.data.item.images).toEqual([ownPhoto(7), ownPhoto(8)]);
      const refused = await edit({ images: [{ url: 'https://example.com/a.jpg', publicId: 'findit/items/a' }] });
      expect(refused.status).toBe(400);
      const stranger = await edit({ images: [ownPhoto(9)] }, bob.token);
      expect(stranger.status).toBe(403);
      const cleared = await edit({ images: [] });
      expect(cleared.body.data.item.images).toEqual([]);
      expect(cleared.body.data.item.image).toBeNull();
    });
  });
});
