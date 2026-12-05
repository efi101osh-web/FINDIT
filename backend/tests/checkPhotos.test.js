// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Tests for `npm run check:photos`. No database and no real Cloudinary are used.
// Found on the owner's laptop: the old check said "Photo upload is ready" while every real upload was refused,
// because it only pinged Cloudinary. It now also sends a real test picture.

// Load the check and the test picture.
const { checkPhotos, TINY_PNG } = require('../scripts/checkPhotos');
// Load the file-type detector, to prove the test picture is a real PNG.
const { detectImageType } = require('../src/services/imageService');
// Load the test settings.
const { makeTestConfig } = require('./helpers/testConfig');
// Load the pretend Cloudinary and its settings.
const { CLOUDINARY_ENV, makeFakeCloudinary, expectedSignature } = require('./helpers/photos');

// Run the check against a pretend Cloudinary and collect everything it printed.
async function run({ ping = 'ok', upload = 'ok', settings = CLOUDINARY_ENV } = {}) {
  // 'refuse-folder' means: refuse any upload that names a folder, accept one that does not.
  const folderOnly = upload === 'refuse-folder';
  // The pretend upload endpoint (for 'refuse-folder' it is a normal one, and the wrapper below does the refusing).
  const fake = makeFakeCloudinary({ behaviour: folderOnly ? 'ok' : upload });
  // Pretend internet: the ping gets its own answer, everything else goes to the pretend upload.
  const fetchImpl = async (url, init) => {
    // The ping.
    if (String(url).endsWith('/ping')) {
      // No internet.
      if (ping === 'network') throw new Error('getaddrinfo ENOTFOUND api.cloudinary.com');
      // A refusal such as a wrong secret.
      if (ping === 401) return { ok: false, status: 401 };
      // All fine.
      return { ok: true, status: 200 };
    }
    // The upload that names a folder is refused in the 'refuse-folder' case (it is still written down by the pretend endpoint).
    if (folderOnly && init.body.get('folder')) {
      // Write it down, as the real endpoint would see it.
      await fake.fetchImpl(url, init);
      // Cloudinary's real wording for a key that may not create things.
      return { ok: false, status: 403, json: async () => ({ error: { message: 'Request forbidden due to missing permissions (actions=["create"])' } }) };
    }
    // The upload.
    return fake.fetchImpl(url, init);
  };
  // What was printed.
  const said = [];
  const complained = [];
  // Run it.
  const code = await checkPhotos({ config: makeTestConfig(settings), fetchImpl, say: (line) => said.push(line), complain: (line) => complained.push(line) });
  // Hand back everything.
  return { code, said, complained, calls: fake.calls, all: [...said, ...complained].join('\n') };
}

// The check's behaviour.
describe('checkPhotos', () => {
  // Everything works.
  test('succeeds only after a real test upload was stored', async () => {
    const { code, said, calls } = await run();
    expect(code).toBe(0);
    expect(said.join('\n')).toContain('Photo upload is ready.');
    // The test picture went to Cloudinary the way a report photo does: signed, into the report photo folder, as a PNG.
    expect(calls).toHaveLength(1);
    expect(calls[0].folder).toBe('findit/items');
    expect(calls[0].fileType).toBe('image/png');
    expect(calls[0].fileSize).toBe(TINY_PNG.length);
    expect(calls[0].signature).toBe(expectedSignature('findit/items', calls[0].timestamp));
  });

  // The bug found on the owner's laptop: ping fine, upload refused.
  test('does NOT say ready when the ping is fine but Cloudinary refuses to store the picture', async () => {
    const { code, all, complained } = await run({ upload: 'refuse' });
    expect(code).toBe(1);
    expect(all).not.toContain('Photo upload is ready');
    expect(complained.join('\n')).toContain('NOT ready');
    expect(complained.join('\n')).toContain('Cloudinary refused the upload');
  });

  // The new diagnostic: is it the key or the folder?
  test('after a refusal it tries once with no folder, and says the folder is the problem when that works', async () => {
    const { code, all, calls } = await run({ upload: 'refuse-folder' });
    expect(code).toBe(1);
    // Still not ready: the server always uses the folder.
    expect(all).not.toContain('Photo upload is ready');
    expect(all).toContain('WITHOUT a folder was stored');
    expect(all).toContain('the problem is the folder');
    // Two uploads were tried: first into the folder, then with none.
    expect(calls).toHaveLength(2);
    expect(calls[0].folder).toBe('findit/items');
    expect(calls[1].folder).toBeNull();
    // The folder-less upload is signed too, from the timestamp alone.
    expect(calls[1].signature).toBe(require('crypto').createHash('sha1').update(`timestamp=${calls[1].timestamp}${CLOUDINARY_ENV.CLOUDINARY_API_SECRET}`).digest('hex'));
  });

  // And when it is refused with no folder as well, it is the key.
  test('says the key itself is refused when the upload fails with no folder too', async () => {
    const { code, all, calls } = await run({ upload: 'refuse' });
    expect(code).toBe(1);
    expect(all).toContain('Refused without a folder too');
    expect(all).toContain('Invalid api_key');
    // The advice names the usual fix: the key's role.
    expect(all).toContain('Assign Roles');
    expect(all).toContain('Master Admin');
    expect(all).not.toContain('Photo upload is ready');
    expect(calls).toHaveLength(2);
    expect(calls[1].folder).toBeNull();
    // The secret is never printed by the diagnostic either.
    expect(all).not.toContain(CLOUDINARY_ENV.CLOUDINARY_API_SECRET);
  });

  // Also when the upload cannot reach Cloudinary at all.
  test('does not say ready when the upload cannot reach Cloudinary', async () => {
    const { code, all } = await run({ upload: 'network' });
    expect(code).toBe(1);
    expect(all).not.toContain('Photo upload is ready');
  });

  // The old problems are still reported, and no upload is tried after them.
  test('reports a refused key, no internet and missing settings without trying an upload', async () => {
    const refused = await run({ ping: 401 });
    expect(refused.code).toBe(1);
    expect(refused.complained.join('\n')).toContain('did not accept the settings (answer 401)');
    expect(refused.calls).toHaveLength(0);
    const offline = await run({ ping: 'network' });
    expect(offline.code).toBe(1);
    expect(offline.complained.join('\n')).toContain('Could not reach Cloudinary');
    expect(offline.calls).toHaveLength(0);
    const unset = await run({ settings: {} });
    expect(unset.code).toBe(1);
    expect(unset.complained.join('\n')).toContain('not in backend/.env');
  });

  // The person can tell which key is being used, and the secret is never printed.
  test('shows only the last four characters of the key and never the secret', async () => {
    const { all } = await run();
    expect(all).toContain(`API key ending in ${CLOUDINARY_ENV.CLOUDINARY_API_KEY.slice(-4)}`);
    expect(all).not.toContain(CLOUDINARY_ENV.CLOUDINARY_API_KEY);
    expect(all).not.toContain(CLOUDINARY_ENV.CLOUDINARY_API_SECRET);
  });

  // The test picture must be a real PNG, or Cloudinary would refuse it for the wrong reason.
  test('the test picture is a real, valid PNG', () => {
    expect(detectImageType(TINY_PNG)).toBe('image/png');
    expect(TINY_PNG.length).toBe(69);
    // Every PNG chunk has a correct checksum.
    const zlib = require('zlib');
    let offset = 8;
    while (offset < TINY_PNG.length) {
      const length = TINY_PNG.readUInt32BE(offset);
      const body = TINY_PNG.subarray(offset + 4, offset + 8 + length);
      expect(zlib.crc32(body)).toBe(TINY_PNG.readUInt32BE(offset + 8 + length));
      offset += 12 + length;
    }
  });
});
