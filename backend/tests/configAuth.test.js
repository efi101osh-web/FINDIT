// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Tests for the authentication-related settings (token key, token lifetime, password
// hashing strength, allowed email domains).

// Load Node's utility tools.
const util = require('util');
// Load the settings reader.
const { loadConfig } = require('../src/config/env');

// A long fake signing key.
const SECRET = 'k3y-'.repeat(12); // 48 characters

// Tests for the token signing key.
describe('JWT_SECRET (a secret)', () => {
  // Check that it is optional to load and readable when set.
  test('is optional to load (the server itself refuses to start without it) and readable when set', () => {
    expect(loadConfig({}).jwtSecret).toBeUndefined();
    expect(loadConfig({ JWT_SECRET: SECRET }).jwtSecret).toBe(SECRET);
  });

  // Check that a short key is refused without showing it.
  test('refuses a short secret, with a message that points to the generator and never shows the value', () => {
    let message = '';
    try {
      loadConfig({ JWT_SECRET: 'short-secret-value' });
    } catch (err) {
      message = err.message;
    }
    expect(message).toMatch(/at least 32 characters/);
    expect(message).toMatch(/npm run make:secret/);
    expect(message).not.toContain('short-secret-value');
  });

  // Check that a placeholder from the instructions is refused.
  test('refuses a placeholder left in from the instructions (spaces or < > make it obviously not a real key)', () => {
    for (const value of ['<paste the 96-character key here>', 'paste the generated key here and nothing else!', `${SECRET}<`, `${SECRET} extra`]) {
      expect(() => loadConfig({ JWT_SECRET: value })).toThrow(/placeholder was probably left in/);
    }
  });

  // Check that a generated key is accepted.
  test('accepts the exact kind of key that npm run make:secret produces', () => {
    const generated = require('crypto').randomBytes(48).toString('hex');
    expect(loadConfig({ JWT_SECRET: generated }).jwtSecret).toBe(generated);
  });

  // Check that obvious placeholders are refused.
  test('refuses obvious placeholders even when long enough', () => {
    expect(() => loadConfig({ JWT_SECRET: 'changeme'.padEnd(40, 'x') })).toThrow(/placeholder/);
    expect(() => loadConfig({ JWT_SECRET: 'your-secret-goes-here-and-it-is-long' })).toThrow(/placeholder/);
  });

  // Check that printing the settings never leaks the key.
  test('cannot leak by printing or serialising the whole config', () => {
    const cfg = loadConfig({ JWT_SECRET: SECRET });
    expect(JSON.stringify(cfg)).not.toContain(SECRET);
    expect(util.inspect(cfg)).not.toContain(SECRET);
    expect(Object.keys(cfg)).not.toContain('jwtSecret');
  });
});

// Tests for the token lifetime.
describe('JWT_EXPIRES_IN', () => {
  // Check the default and the accepted units.
  test('defaults to 7d and accepts minutes, hours and days', () => {
    expect(loadConfig({}).jwtExpiresIn).toBe('7d');
    for (const v of ['15m', '12h', '30d']) expect(loadConfig({ JWT_EXPIRES_IN: v }).jwtExpiresIn).toBe(v);
  });

  // Check that bad values are refused.
  test.each(['31d', '0d', '7', 'abc', '1w', '999999d', '720h1', '44641m'])('refuses "%s"', (v) => {
    expect(() => loadConfig({ JWT_EXPIRES_IN: v })).toThrow(/JWT_EXPIRES_IN/);
  });
});

// Tests for the password scrambling strength.
describe('BCRYPT_ROUNDS', () => {
  // Check the default.
  test('defaults to 12', () => {
    expect(loadConfig({}).bcryptRounds).toBe(12);
  });

  // Check the accepted range.
  test('accepts 4 to 15, refuses anything else', () => {
    expect(loadConfig({ BCRYPT_ROUNDS: '4' }).bcryptRounds).toBe(4);
    expect(loadConfig({ BCRYPT_ROUNDS: '15' }).bcryptRounds).toBe(15);
    for (const v of ['3', '16', 'abc', '12.5', '-1']) {
      expect(() => loadConfig({ BCRYPT_ROUNDS: v })).toThrow(/BCRYPT_ROUNDS/);
    }
  });

  // Check that production refuses a weak setting.
  test('production refuses a weak setting but development and test allow it', () => {
    expect(() => loadConfig({ NODE_ENV: 'production', BCRYPT_ROUNDS: '9' })).toThrow(/too weak for production/);
    expect(loadConfig({ NODE_ENV: 'production', BCRYPT_ROUNDS: '10' }).bcryptRounds).toBe(10);
    expect(loadConfig({ NODE_ENV: 'test', BCRYPT_ROUNDS: '4' }).bcryptRounds).toBe(4);
  });
});

// Tests for the allowed email domains.
describe('ALLOWED_EMAIL_DOMAINS', () => {
  // Check that the default lets anyone register.
  test('defaults to "anyone may register" (an empty list)', () => {
    expect(loadConfig({}).allowedEmailDomains).toEqual([]);
  });

  // Check that the list is parsed and tidied.
  test('parses a list, trims, lower-cases and forgives a leading @', () => {
    expect(loadConfig({ ALLOWED_EMAIL_DOMAINS: ' @University.edu, mail.example.org ,, ' }).allowedEmailDomains).toEqual([
      'university.edu',
      'mail.example.org',
    ]);
  });

  // Check that bad domains are refused.
  test.each(['not a domain', 'localhost', 'a..b.com', '-bad.com', 'university'])('refuses "%s"', (v) => {
    expect(() => loadConfig({ ALLOWED_EMAIL_DOMAINS: v })).toThrow(/ALLOWED_EMAIL_DOMAINS/);
  });
});

// Tests for the rate-limit settings.
describe('rate limit settings', () => {
  // Check that they are optional.
  test('are optional: nothing set means "use the built-in defaults"', () => {
    expect(loadConfig({}).rateLimits).toEqual({});
  });

  // Check that they can be tuned.
  test('can be tuned from the environment', () => {
    expect(
      loadConfig({ RATE_LIMIT_GLOBAL_MAX: '900', RATE_LIMIT_LOGIN_FAILURES: '5', RATE_LIMIT_REGISTER_MAX: ' 50 ' }).rateLimits
    ).toEqual({ globalMax: 900, loginFailuresMax: 5, registerMax: 50 });
  });

  // Check that bad values are refused.
  test.each([
    ['RATE_LIMIT_GLOBAL_MAX', '0'],
    ['RATE_LIMIT_LOGIN_FAILURES', 'many'],
    ['RATE_LIMIT_REGISTER_MAX', '1.5'],
    ['RATE_LIMIT_GLOBAL_MAX', '1000001'],
    ['RATE_LIMIT_LOGIN_FAILURES', '-3'],
  ])('refuses %s=%s', (name, value) => {
    expect(() => loadConfig({ [name]: value })).toThrow(new RegExp(name));
  });

  // Check that the settings cannot be changed afterwards.
  test('the settings object cannot be changed afterwards', () => {
    expect(Object.isFrozen(loadConfig({ RATE_LIMIT_GLOBAL_MAX: '5' }).rateLimits)).toBe(true);
  });
});

// Tests for the Cloudinary (photo) settings.
describe('Cloudinary settings', () => {
  // The three values that switch photos on.
  const ALL = { CLOUDINARY_CLOUD_NAME: 'demo-cloud', CLOUDINARY_API_KEY: '111222333', CLOUDINARY_API_SECRET: 'super-secret-value' };

  // Photos are optional, so a server with none of them still starts.
  test('are optional: nothing set means photos are off', () => {
    const cfg = loadConfig({});
    expect(cfg.cloudName).toBeUndefined();
    expect(cfg.cloudinaryApiKey).toBeUndefined();
    expect(cfg.cloudinaryApiSecret).toBeUndefined();
  });

  // With all three, the values are available to the server.
  test('are read when all three are set (and trimmed)', () => {
    const cfg = loadConfig({ ...ALL, CLOUDINARY_CLOUD_NAME: '  demo-cloud ' });
    expect(cfg.cloudName).toBe('demo-cloud');
    expect(cfg.cloudinaryApiKey).toBe('111222333');
    expect(cfg.cloudinaryApiSecret).toBe('super-secret-value');
  });

  // The key and the secret must never show up when the config is printed.
  test('the key and the secret are hidden when the config is printed', () => {
    const printed = JSON.stringify(loadConfig(ALL));
    expect(printed).toContain('demo-cloud');
    expect(printed).not.toContain('111222333');
    expect(printed).not.toContain('super-secret-value');
  });

  // Half a setup is a mistake, and the message says which ones are missing.
  test.each([
    [{ CLOUDINARY_CLOUD_NAME: 'demo-cloud' }, /CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET/],
    [{ CLOUDINARY_API_KEY: '1', CLOUDINARY_API_SECRET: '2' }, /CLOUDINARY_CLOUD_NAME/],
  ])('refuses a partial setup %j', (partial, message) => {
    expect(() => loadConfig(partial)).toThrow(message);
  });

  // A placeholder that was never replaced, or a strange cloud name, is refused.
  test('refuses a left-over placeholder and an unsafe cloud name', () => {
    expect(() => loadConfig({ ...ALL, CLOUDINARY_API_SECRET: '<your secret>' })).toThrow(/placeholder/);
    expect(() => loadConfig({ ...ALL, CLOUDINARY_CLOUD_NAME: 'bad/name' })).toThrow(/CLOUDINARY_CLOUD_NAME/);
  });
});
