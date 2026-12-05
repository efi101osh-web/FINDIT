// Load the claim form checks.
import { CLAIM_MIN_LENGTH, EVIDENCE_MAX, EXPLANATION_MAX, claimBody, validateClaim } from '../src/utils/claimValidation';
// Load the helpers that compare with the real backend.
import { describeWithBackend, fromBackend } from './helpers/backend';

// A text of the given length.
const text = (length) => 'a'.repeat(length);
// A form that passes every check.
const good = { explanation: 'I lost these keys on Tuesday near the bench.', privateEvidence: 'The red tag says F-12 on the back.' };

// Check that a good form has no problems.
test('a complete form has no problems', () => {
  expect(validateClaim(good)).toEqual({});
});

// Check that empty boxes are refused with a clear sentence.
test('empty boxes are refused, and each box names its own problem', () => {
  expect(validateClaim({ explanation: '', privateEvidence: '   ' })).toEqual({
    explanation: 'Enter explanation.',
    privateEvidence: 'Enter private evidence.',
  });
  expect(validateClaim({})).toEqual({ explanation: 'Enter explanation.', privateEvidence: 'Enter private evidence.' });
});

// Check the length limits, one box at a time.
test('too short and too long are refused, on the exact boundary', () => {
  expect(validateClaim({ ...good, explanation: text(CLAIM_MIN_LENGTH - 1) }).explanation).toMatch(/at least 10/);
  expect(validateClaim({ ...good, explanation: text(CLAIM_MIN_LENGTH) })).toEqual({});
  expect(validateClaim({ ...good, explanation: text(EXPLANATION_MAX) })).toEqual({});
  expect(validateClaim({ ...good, explanation: text(EXPLANATION_MAX + 1) }).explanation).toMatch(/at most 1000/);
  expect(validateClaim({ ...good, privateEvidence: text(CLAIM_MIN_LENGTH - 1) }).privateEvidence).toMatch(/at least 10/);
  expect(validateClaim({ ...good, privateEvidence: text(EVIDENCE_MAX) })).toEqual({});
  expect(validateClaim({ ...good, privateEvidence: text(EVIDENCE_MAX + 1) }).privateEvidence).toMatch(/at most 2000/);
});

// Check that spaces around the text do not count towards the length.
test('spaces around the text are not counted', () => {
  expect(validateClaim({ ...good, explanation: `   ${text(CLAIM_MIN_LENGTH - 1)}   ` }).explanation).toMatch(/at least 10/);
});

// Check that line breaks are fine but hidden control characters are not.
test('line breaks are allowed, hidden control characters are not', () => {
  expect(validateClaim({ ...good, explanation: 'Line one of the story.\nLine two of the story.' })).toEqual({});
  expect(validateClaim({ ...good, privateEvidence: 'Hidden\u0007bell character here.' }).privateEvidence).toMatch(/not allowed/);
});

// Check that the body sent to the server is trimmed and has exactly three fields.
test('the body is trimmed and has exactly the three fields the server accepts', () => {
  expect(claimBody('s2', { explanation: '  why it is mine  ', privateEvidence: '  the proof  ' })).toEqual({
    foundItemId: 's2',
    explanation: 'why it is mine',
    privateEvidence: 'the proof',
  });
});

// Compare the phone's rules with the real backend's.
describeWithBackend('the claim form follows the same rules as the real backend', () => {
  // Will hold the backend's claim form rule.
  let createClaimSchema;
  // Load it before the tests.
  beforeAll(() => {
    ({ createClaimSchema } = fromBackend('src/validators/claimValidators.js'));
  });

  // The cases to compare: the phone and the server must agree on each one.
  const cases = [
    ['a good form', good],
    ['an empty explanation', { ...good, explanation: '' }],
    ['an empty proof', { ...good, privateEvidence: '' }],
    ['explanation 9 characters', { ...good, explanation: text(9) }],
    ['explanation 10 characters', { ...good, explanation: text(10) }],
    ['explanation 1000 characters', { ...good, explanation: text(1000) }],
    ['explanation 1001 characters', { ...good, explanation: text(1001) }],
    ['proof 9 characters', { ...good, privateEvidence: text(9) }],
    ['proof 2000 characters', { ...good, privateEvidence: text(2000) }],
    ['proof 2001 characters', { ...good, privateEvidence: text(2001) }],
    ['a control character', { ...good, explanation: 'Hidden\u0007bell character here.' }],
    ['line breaks', { ...good, privateEvidence: 'First line of proof.\nSecond line of proof.' }],
  ];
  // Check each case.
  test.each(cases)('phone and server agree: %s', (name, values) => {
    // What the server says.
    const server = createClaimSchema.safeParse({ foundItemId: '665f3d1e9b1d4a0012ab3650', ...values });
    // The boxes the server complains about.
    const serverFields = server.success ? [] : [...new Set(server.error.issues.map((issue) => issue.path[0]))].sort();
    // What the phone says.
    const phoneFields = Object.keys(validateClaim(values)).sort();
    // They must name the same boxes.
    expect(phoneFields).toEqual(serverFields);
  });
});
