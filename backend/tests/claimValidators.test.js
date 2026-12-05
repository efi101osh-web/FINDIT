// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Tests for the shape of every claim request. No database is needed.

// Load the rules under test.
const { createClaimSchema, listMyClaimsQuery, adminListClaimsQuery, adminReviewClaimSchema } = require('../src/validators/claimValidators');

// A valid report id.
const ID = '665f2a7e9b1d4a0012ab3502';
// A valid new claim.
const GOOD = { foundItemId: ID, explanation: 'I dropped them outside the library.', privateEvidence: 'Blue tag says LAB-3.' };

// The new-claim rules.
describe('createClaimSchema', () => {
  // The normal case.
  test('accepts a good claim and trims the text', () => {
    // Check a claim with extra spaces.
    const result = createClaimSchema.safeParse({ ...GOOD, explanation: '  I dropped them outside the library.  ' });
    // It passes.
    expect(result.success).toBe(true);
    // The spaces are gone.
    expect(result.data.explanation).toBe('I dropped them outside the library.');
  });

  // Each rule on its own.
  test.each([
    ['a missing report id', { ...GOOD, foundItemId: undefined }],
    ['a report id that is not 24 hex characters', { ...GOOD, foundItemId: 'abc' }],
    ['a too-short explanation', { ...GOOD, explanation: 'mine' }],
    ['a too-long explanation', { ...GOOD, explanation: 'x'.repeat(1001) }],
    ['a too-short proof', { ...GOOD, privateEvidence: 'blue' }],
    ['a too-long proof', { ...GOOD, privateEvidence: 'x'.repeat(2001) }],
    ['a status chosen by the caller', { ...GOOD, status: 'APPROVED' }],
    ['a claimant chosen by the caller', { ...GOOD, claimantId: ID }],
    ['a review note written by the caller', { ...GOOD, reviewNote: 'ok' }],
    ['a hidden control character', { ...GOOD, explanation: 'I dropped them \u0007 outside.' }],
  ])('refuses %s', (label, body) => {
    // Check it.
    expect(createClaimSchema.safeParse(body).success).toBe(false);
  });

  // Line breaks are fine in a long explanation.
  test('allows line breaks in the text', () => {
    // Check a claim with a line break in the proof.
    expect(createClaimSchema.safeParse({ ...GOOD, privateEvidence: 'Line one\nLine two' }).success).toBe(true);
  });
});

// The list rules.
describe('claim list queries', () => {
  // Defaults.
  test('fill in the page, limit and (for the queue) oldest-first order', () => {
    // My claims.
    expect(listMyClaimsQuery.parse({})).toEqual({ page: 1, limit: 20 });
    // The queue.
    expect(adminListClaimsQuery.parse({})).toEqual({ sort: 'oldest', page: 1, limit: 20 });
  });
  // Bad values.
  test('refuse an unknown status, an unknown sort and unknown options', () => {
    // A status that does not exist.
    expect(listMyClaimsQuery.safeParse({ status: 'NOPE' }).success).toBe(false);
    // A sort that does not exist.
    expect(adminListClaimsQuery.safeParse({ sort: 'random' }).success).toBe(false);
    // An option that is not listed.
    expect(adminListClaimsQuery.safeParse({ claimantId: ID }).success).toBe(false);
  });
});

// The review rules.
describe('adminReviewClaimSchema', () => {
  // An approval needs no note.
  test('accepts an approval with or without a note', () => {
    // Without a note.
    expect(adminReviewClaimSchema.safeParse({ decision: 'APPROVE' }).success).toBe(true);
    // With a note.
    expect(adminReviewClaimSchema.safeParse({ decision: 'APPROVE', note: 'Collect from the Security Office.' }).success).toBe(true);
  });
  // A rejection must say why.
  test('refuses a rejection without a note and points at the note field', () => {
    // Without a note.
    const result = adminReviewClaimSchema.safeParse({ decision: 'REJECT' });
    // Refused.
    expect(result.success).toBe(false);
    // Pointing at the note.
    expect(result.error.issues[0].path).toEqual(['note']);
    // With a note it passes.
    expect(adminReviewClaimSchema.safeParse({ decision: 'REJECT', note: 'Does not match.' }).success).toBe(true);
  });
  // Only two decisions exist.
  test('refuses any other decision or field', () => {
    // A decision that is not allowed.
    expect(adminReviewClaimSchema.safeParse({ decision: 'WITHDRAWN' }).success).toBe(false);
    // A field that is not accepted.
    expect(adminReviewClaimSchema.safeParse({ decision: 'APPROVE', status: 'APPROVED' }).success).toBe(false);
    // A note that is too long.
    expect(adminReviewClaimSchema.safeParse({ decision: 'REJECT', note: 'x'.repeat(1001) }).success).toBe(false);
  });
});
