// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Password hashing with bcrypt (the `bcryptjs` library: the same algorithm, written in
// plain JavaScript so it installs everywhere; see documentation/DECISIONS.md D-006).
//
// A "hash" is a one-way scramble: from the hash you cannot get the password back, but you
// can check whether a typed password produces the same hash. We store only hashes.

// Load the bcrypt password-scrambling library.
const bcrypt = require('bcryptjs');

// Builds the password helper; `rounds` is how much work each scramble costs.
function createPasswordService({ rounds }) {
  // A hash of a throwaway value, made once. When someone logs in with an email that does not
  // exist, we still do a full password check against this, so "unknown email" takes as long as
  // "wrong password". Otherwise the response time would reveal which emails have accounts.
  let dummyHash;
  // Make the throwaway hash the first time, then reuse it.
  function getDummyHash() {
    // Create it only once.
    if (!dummyHash) dummyHash = bcrypt.hash('not-a-real-password-just-for-timing', rounds);
    // Hand it back.
    return dummyHash;
  }

  // Hand back the three password actions.
  return {
    // Scramble a password for storing.
    hash: (plain) => bcrypt.hash(plain, rounds),
    // Check a typed password against a stored hash.
    verify: (plain, hash) => bcrypt.compare(plain, hash),
    // Pretend to check a password, only to take the same time as a real check.
    async verifyAgainstDummy(plain) {
      // Do a real check against the throwaway hash.
      await bcrypt.compare(plain, await getDummyHash());
      // The pretend check never succeeds.
      return false;
    },
  };
}

// Make this builder available to other files.
module.exports = createPasswordService;
