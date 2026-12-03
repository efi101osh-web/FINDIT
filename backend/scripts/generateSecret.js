// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// `npm run make:secret`: prints a strong random value to use as JWT_SECRET.
// It is generated on your own machine and is not stored or sent anywhere.

// Load Node's built-in cryptography tools.
const crypto = require('crypto');

// Print 48 random bytes as text, to use as the token-signing key.
console.log(crypto.randomBytes(48).toString('hex'));
