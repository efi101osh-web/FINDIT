// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Reads the app's settings from environment variables, checks them, and returns
// one frozen `config` object for the rest of the code to use.
//
// "Fail fast": if a setting is wrong the app refuses to start and says why,
// instead of failing in a confusing way later.
//
// During development the settings come from a file called `.env` in the backend
// folder (copied from `.env.example`). That file is private and never committed.
// Real environment variables, if set, always win over the file.
//
// IMPORTANT: `loadConfig` itself never reads any file. It only checks the values
// it is given. That keeps the automated tests completely independent of your
// private `.env` (so a test can never accidentally touch your real database).

// Load Node's tool for building file paths.
const path = require('path');
// Load the tool that reads the private settings file.
const dotenv = require('dotenv');

// The only modes the app may run in.
const ALLOWED_ENVIRONMENTS = ['development', 'test', 'production'];
// The port the server listens on unless told otherwise.
const DEFAULT_PORT = '4000';
// The default database name inside the cluster.
const DEFAULT_DB_NAME = 'findit';
// The website address the admin dashboard uses while you work on it (Vite's address).
const DEFAULT_CORS_ORIGINS = 'http://localhost:5173'; // the admin dashboard's dev address (Vite)
// Login tokens last 7 days by default.
const DEFAULT_JWT_EXPIRES_IN = '7d';
// The longest a login token may last: 30 days. Tokens cannot be taken back, so they are kept short-lived.
const MAX_JWT_LIFETIME_MINUTES = 30 * 24 * 60; // 30 days: tokens cannot be revoked, so keep them short-lived
// How much work each password scramble costs by default.
const DEFAULT_BCRYPT_ROUNDS = 12;
// How long to wait for the database by default: 10 seconds.
const DEFAULT_DB_TIMEOUT_MS = 10000;

/** Clean and check the MongoDB connection string. It is a SECRET: never put it in a message. */
function parseMongoUri(raw) {
  // Turn the setting into trimmed text.
  const uri = String(raw || '').trim();
  // No connection string was given.
  if (uri === '') return undefined;

  // The most common beginner slip: pasting the whole line ("MONGODB_URI=...") after the
  // "=", so the label appears twice. Say so plainly, without repeating the value (a secret).
  if (/^MONGODB_URI\s*=/i.test(uri)) {
    // Explain the slip without repeating the value, which is a secret.
    throw new Error(
      'Invalid MONGODB_URI. The value starts with "MONGODB_URI=" again. In backend/.env the label ' +
        'must appear only once, at the very start of the line: MONGODB_URI=mongodb://... ' +
        '(delete the second "MONGODB_URI=").'
    );
  }
  // It must start with the MongoDB address prefix.
  if (!/^mongodb(\+srv)?:\/\//.test(uri)) {
    // Say so, and say where to look.
    throw new Error(
      'Invalid MONGODB_URI. It must start with "mongodb+srv://" or "mongodb://". Check the very ' +
        'beginning of the value in backend/.env: nothing may come before "mongodb".'
    );
  }
  // A leftover < > placeholder means the password was never filled in.
  if (/[<>]/.test(uri)) {
    // Tell them to replace the whole placeholder.
    throw new Error(
      'MONGODB_URI still contains a placeholder such as <db_password>. ' +
        'Replace the whole placeholder, including the < and > signs, with the real value.'
    );
  }
  // Spaces or line breaks would break the address.
  if (/\s/.test(uri)) {
    // Say so.
    throw new Error('Invalid MONGODB_URI. It must not contain spaces or line breaks.');
  }
  // Hand back the cleaned connection string.
  return uri;
}

/** The database name inside the cluster (Atlas holds many databases). */
function parseDbName(raw) {
  // Use the default when none is set, and trim spaces.
  const name = String(raw || DEFAULT_DB_NAME).trim();
  // Only short names of letters, digits, _ and - are allowed.
  if (!/^[A-Za-z0-9_-]{1,38}$/.test(name)) {
    // Say what is allowed.
    throw new Error(
      `Invalid MONGODB_DB_NAME "${name}". Use 1 to 38 letters, digits, "_" or "-".`
    );
  }
  // Hand back the name.
  return name;
}

/**
 * Websites (browsers) allowed to call this API, as a list of origins like
 * "http://localhost:5173". Wildcards are refused on purpose.
 */
function parseCorsOrigins(raw) {
  // Use the default list when none is set.
  const text = raw === undefined || String(raw).trim() === '' ? DEFAULT_CORS_ORIGINS : String(raw);
  // Turn the comma-separated text into a clean list of origins.
  return text
    // Split at the commas,
    .split(',')
    // remove spaces around each one,
    .map((item) => item.trim())
    // drop empty items,
    .filter((item) => item !== '')
    // and check each one.
    .map((item) => {
      // Allowing everyone is refused.
      if (item === '*') {
        // Say so.
        throw new Error('Invalid CORS_ORIGINS. "*" (allow everyone) is not permitted. List each website.');
      }
      // Tidy the address: lower case, and forgive one slash at the end.
      const origin = item.replace(/\/$/, '').toLowerCase(); // forgive one trailing slash
      // It must look like http://host:port, with no path.
      if (!/^https?:\/\/[^/\s]+$/.test(origin)) {
        // Explain the right form.
        throw new Error(
          `Invalid CORS_ORIGINS entry "${item}". Use the form http://host:port with no path, e.g. http://localhost:5173.`
        );
      }
      // Keep the cleaned origin.
      return origin;
    });
}

/** How long to wait for the database to answer when connecting, in milliseconds (slow networks need longer). */
function parseDbTimeout(raw) {
  // Use the default when none is set.
  const text = String(raw === undefined || String(raw).trim() === '' ? DEFAULT_DB_TIMEOUT_MS : raw).trim();
  // Read it as a number.
  const value = Number(text);
  // It must be whole milliseconds from 1000 to 120000.
  if (!/^\d+$/.test(text) || value < 1000 || value > 120000) {
    // Say what is allowed.
    throw new Error(
      `Invalid MONGODB_TIMEOUT_MS "${text}". Use a whole number of milliseconds from 1000 to 120000 (for example 30000 means 30 seconds).`
    );
  }
  // Hand back the number.
  return value;
}

/** The key that signs login tokens. A SECRET: never put it in a message. */
function parseJwtSecret(raw) {
  // Trim spaces; the signing key is a secret.
  const secret = String(raw || '').trim();
  // No key was given (the server will refuse to start later).
  if (secret === '') return undefined;
  // A real key (from `npm run make:secret`) is one unbroken run of letters and digits. Spaces or
  // < > mean a placeholder such as "<paste the key here>" was left in, which would be a guessable "secret".
  if (/[<>\s]/.test(secret)) {
    // Say that a placeholder was probably left in.
    throw new Error(
      'Invalid JWT_SECRET. It contains spaces or < > characters, so a placeholder was probably left in. ' +
        'Paste only the generated key, nothing else. Generate one with: npm run make:secret'
    );
  }
  // A short key is easy to guess.
  if (secret.length < 32) {
    // Say how long it must be.
    throw new Error(
      'Invalid JWT_SECRET. It is too short: use at least 32 characters. ' +
        'Generate a strong one with: npm run make:secret'
    );
  }
  // Common placeholder words are refused.
  if (/^(change.?me|your.?secret|secret|password|example|placeholder)/i.test(secret)) {
    // Say so.
    throw new Error(
      'Invalid JWT_SECRET. It looks like a placeholder. Generate a real random one with: npm run make:secret'
    );
  }
  // Hand back the key.
  return secret;
}

/** How long a login token stays valid, e.g. 15m, 12h, 7d (at most 30 days). */
function parseJwtExpiresIn(raw) {
  // Use the default (7 days) when none is set.
  const value = String(raw || DEFAULT_JWT_EXPIRES_IN).trim();
  // Split it into a number and a unit (m, h or d).
  const match = /^([1-9]\d{0,3})([mhd])$/.exec(value);
  // It does not look like 15m, 12h or 7d.
  if (!match) {
    // Say what the right form is.
    throw new Error(
      `Invalid JWT_EXPIRES_IN "${value}". Use a number and a unit: m (minutes), h (hours) or d (days), e.g. 15m, 12h, 7d.`
    );
  }
  // Work out the lifetime in minutes.
  const minutes = Number(match[1]) * { m: 1, h: 60, d: 1440 }[match[2]];
  // Tokens cannot be cancelled early, so very long lifetimes are refused.
  if (minutes > MAX_JWT_LIFETIME_MINUTES) {
    // Say so.
    throw new Error('Invalid JWT_EXPIRES_IN. Tokens cannot be revoked early, so the longest allowed is 30d.');
  }
  // Hand back the lifetime.
  return value;
}

/** How slow password hashing is on purpose (higher = safer but slower). */
function parseBcryptRounds(raw, nodeEnv) {
  // Use the default when none is set.
  const text = String(raw === undefined || raw === '' ? DEFAULT_BCRYPT_ROUNDS : raw).trim();
  // Read it as a number.
  const rounds = Number(text);
  // It must be a whole number from 4 to 15.
  if (!/^\d+$/.test(text) || rounds < 4 || rounds > 15) {
    // Say what is allowed.
    throw new Error(`Invalid BCRYPT_ROUNDS "${text}". Use a whole number from 4 to 15.`);
  }
  // In production, weak settings are refused.
  if (nodeEnv === 'production' && rounds < 10) {
    // Say so.
    throw new Error('Invalid BCRYPT_ROUNDS. Values below 10 are too weak for production.');
  }
  // Hand back the number.
  return rounds;
}

/** Optional: only these email domains may register (e.g. your university's). Empty = any. */
function parseEmailDomains(raw) {
  // Read the setting as text.
  const text = String(raw || '').trim();
  // None set: any email domain may sign up.
  if (text === '') return [];
  // Turn the list into clean, checked domains.
  return text
    // Split at the commas,
    .split(',')
    // remove spaces and any leading @, in lower case,
    .map((item) => item.trim().toLowerCase().replace(/^@/, ''))
    // drop empty items,
    .filter((item) => item !== '')
    // and check each one.
    .map((domain) => {
      // It must look like a domain, for example university.edu.
      if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(domain)) {
        // Say what is allowed.
        throw new Error(
          `Invalid ALLOWED_EMAIL_DOMAINS entry "${domain}". Use domains like university.edu, separated by commas.`
        );
      }
      // Keep the cleaned domain.
      return domain;
    });
}

/** Optional overrides for the rate limits (see middleware/rateLimiters.js). Unset = built-in defaults. */
function parseRateLimits(env) {
  // Which setting changes which limit.
  const names = {
    // The overall limit per address.
    RATE_LIMIT_GLOBAL_MAX: 'globalMax',
    // The limit on failed logins.
    RATE_LIMIT_LOGIN_FAILURES: 'loginFailuresMax',
    // The limit on sign-ups.
    RATE_LIMIT_REGISTER_MAX: 'registerMax',
  };
  // Where the chosen limits are collected.
  const limits = {};
  // Check each setting in turn.
  for (const [variable, key] of Object.entries(names)) {
    // The value set for this setting, if any.
    const raw = env[variable];
    // Skip settings that are not set.
    if (raw === undefined || String(raw).trim() === '') continue;
    // Read it as text.
    const text = String(raw).trim();
    // Read it as a number.
    const value = Number(text);
    // It must be a whole number from 1 to 1000000.
    if (!/^\d+$/.test(text) || value < 1 || value > 1000000) {
      // Say what is allowed.
      throw new Error(`Invalid ${variable} "${text}". Use a whole number from 1 to 1000000.`);
    }
    // Keep the chosen limit.
    limits[key] = value;
  }
  // Hand back the limits, locked so they cannot be changed.
  return Object.freeze(limits);
}

/**
 * Cloudinary stores the photos. The three settings are optional: with none of them the server
 * still runs, it just cannot take photos. Setting only some of them is a mistake, so say so.
 */
function parseCloudinary(env) {
  // Read the three settings as trimmed text.
  const cloudName = String(env.CLOUDINARY_CLOUD_NAME || '').trim();
  // The API key.
  const apiKey = String(env.CLOUDINARY_API_KEY || '').trim();
  // The API secret.
  const apiSecret = String(env.CLOUDINARY_API_SECRET || '').trim();
  // None set: photos are simply switched off.
  if (!cloudName && !apiKey && !apiSecret) return undefined;
  // Some set but not all: tell the owner which ones are missing.
  const missing = [
    ['CLOUDINARY_CLOUD_NAME', cloudName],
    ['CLOUDINARY_API_KEY', apiKey],
    ['CLOUDINARY_API_SECRET', apiSecret],
  ].filter(([, value]) => !value).map(([name]) => name);
  // Say which ones are missing.
  if (missing.length > 0) {
    // Refuse to start, and name the missing ones.
    throw new Error(`Cloudinary is only partly set up. Also set: ${missing.join(', ')}.`);
  }
  // A leftover < > placeholder means the real value was never pasted in.
  if (/[<>\s]/.test(cloudName + apiKey + apiSecret)) {
    // Refuse to start, and say how to fix it.
    throw new Error('A CLOUDINARY_ setting contains spaces or < > signs. Replace the whole placeholder, including the < and > signs, with the real value.');
  }
  // The cloud name goes into web addresses, so allow only safe characters.
  if (!/^[A-Za-z0-9_-]{2,60}$/.test(cloudName)) {
    // Refuse to start, and say where to find the right name.
    throw new Error('Invalid CLOUDINARY_CLOUD_NAME. Use the "Cloud name" shown on your Cloudinary dashboard (letters, digits, - and _).');
  }
  // Hand back the three values.
  return { cloudName, apiKey, apiSecret };
}

/**
 * Turns raw environment values into a validated config object.
 * Takes `env` as a parameter so tests can try different values without
 * touching the real environment.
 */
function loadConfig(env = process.env) {
  // Which mode we are in (development unless told otherwise).
  const nodeEnv = String(env.NODE_ENV || 'development').trim();
  // Only the known modes are accepted.
  if (!ALLOWED_ENVIRONMENTS.includes(nodeEnv)) {
    // Say which ones are.
    throw new Error(
      `Invalid NODE_ENV "${nodeEnv}". Use one of: ${ALLOWED_ENVIRONMENTS.join(', ')}.`
    );
  }

  // The port as text (4000 unless told otherwise).
  const rawPort = String(env.PORT || DEFAULT_PORT).trim();
  // The port as a number.
  const port = Number(rawPort);
  // It must be a whole number from 1 to 65535.
  if (!/^\d+$/.test(rawPort) || port < 1 || port > 65535) {
    // Say what is allowed.
    throw new Error(`Invalid PORT "${rawPort}". Use a whole number from 1 to 65535.`);
  }

  // Collect every checked setting into one object.
  const config = {
    // The mode.
    nodeEnv,
    // The port.
    port,
    // True when running for real.
    isProduction: nodeEnv === 'production',
    // True when running automated tests.
    isTest: nodeEnv === 'test',
    // The database name.
    dbName: parseDbName(env.MONGODB_DB_NAME),
    // How long to wait for the database.
    dbTimeoutMs: parseDbTimeout(env.MONGODB_TIMEOUT_MS),
    // Websites allowed to call from a browser.
    corsOrigins: parseCorsOrigins(env.CORS_ORIGINS),
    // How long a login lasts.
    jwtExpiresIn: parseJwtExpiresIn(env.JWT_EXPIRES_IN),
    // How costly password scrambling is.
    bcryptRounds: parseBcryptRounds(env.BCRYPT_ROUNDS, nodeEnv),
    // Email domains allowed to sign up (empty means any).
    allowedEmailDomains: parseEmailDomains(env.ALLOWED_EMAIL_DOMAINS),
    // Any custom request limits.
    rateLimits: parseRateLimits(env),
  };

  // The connection string (database password) and the token-signing key are SECRETS.
  // They are stored as NON-enumerable properties so that accidentally printing or
  // JSON-ing the whole config object can never reveal them. You can still read
  // `config.mongodbUri` and `config.jwtSecret` directly.
  Object.defineProperty(config, 'mongodbUri', {
    // The checked connection string.
    value: parseMongoUri(env.MONGODB_URI),
    // Hidden from printing, so it can never leak by accident.
    enumerable: false,
  });
  // The same protection for the token-signing key.
  Object.defineProperty(config, 'jwtSecret', {
    // The checked signing key.
    value: parseJwtSecret(env.JWT_SECRET),
    // Hidden from printing.
    enumerable: false,
  });

  // Photo storage (optional). The cloud name is not secret, so it may be printed.
  const cloudinary = parseCloudinary(env);
  // Without Cloudinary settings this is undefined, and photo upload is switched off.
  config.cloudName = cloudinary ? cloudinary.cloudName : undefined;
  // The Cloudinary key and secret are hidden from printing, like the other secrets.
  Object.defineProperty(config, 'cloudinaryApiKey', { value: cloudinary && cloudinary.apiKey, enumerable: false });
  // The same for the secret that signs uploads.
  Object.defineProperty(config, 'cloudinaryApiSecret', { value: cloudinary && cloudinary.apiSecret, enumerable: false });

  // Hand back the settings, locked so they cannot be changed.
  return Object.freeze(config);
}

/** Used by the real server and scripts: load backend/.env (if present), then validate. */
function loadConfigFromProcess() {
  // Read backend/.env if it exists; real environment variables win.
  dotenv.config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });
  // Check the values and hand back the settings.
  return loadConfig(process.env);
}

// Make these available to other files.
module.exports = { loadConfig, loadConfigFromProcess, DEFAULT_DB_NAME };
