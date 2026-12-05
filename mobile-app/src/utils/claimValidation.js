// The checks on the claim form. The rules are the SAME as the server's (backend/src/validators/claimValidators.js):
// both boxes need 10 to 1000 (explanation) or 10 to 2000 (proof) characters, and hidden control characters are
// refused. They give instant feedback; the server re-checks everything and its answer is the one that counts.
// tests/claimValidation.test.js compares the two.

// The shortest allowed text in either box.
export const CLAIM_MIN_LENGTH = 10;
// The longest explanation.
export const EXPLANATION_MAX = 1000;
// The longest private proof.
export const EVIDENCE_MAX = 2000;
// Matches control characters except line breaks (line breaks are fine in long text).
const CONTROL_EXCEPT_NEWLINES = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

// Check one text box; return a problem sentence, or nothing when it is fine.
function boxProblem(label, raw, max) {
  // Tidy the text (empty when missing).
  const text = String(raw || '').trim();
  // Empty is a problem: both boxes are required.
  if (text.length === 0) return `Enter ${label.toLowerCase()}.`;
  // Shorter than allowed.
  if (text.length < CLAIM_MIN_LENGTH) return `${label} must be at least ${CLAIM_MIN_LENGTH} characters.`;
  // Longer than allowed.
  if (text.length > max) return `${label} must be at most ${max} characters.`;
  // Hidden control characters are not allowed.
  if (CONTROL_EXCEPT_NEWLINES.test(text)) return `${label} contains characters that are not allowed.`;
  // Nothing is wrong.
  return null;
}

/** Returns { field: message } for everything wrong (an empty object when the form is fine). */
export function validateClaim(values) {
  // Collect the problems here, keyed by field name.
  const errors = {};
  // Check the explanation.
  const explanation = boxProblem('Explanation', values.explanation, EXPLANATION_MAX);
  // Check the private proof.
  const privateEvidence = boxProblem('Private evidence', values.privateEvidence, EVIDENCE_MAX);
  // Record the explanation's problem only when there is one.
  if (explanation) errors.explanation = explanation;
  // Record the proof's problem only when there is one.
  if (privateEvidence) errors.privateEvidence = privateEvidence;
  // Return all the problems found.
  return errors;
}

/** The text of both boxes with the spaces trimmed, ready to send to the server. */
export function claimBody(foundItemId, values) {
  // Build the request body.
  return {
    // Which found report is being claimed.
    foundItemId,
    // The reason, trimmed.
    explanation: String(values.explanation || '').trim(),
    // The private proof, trimmed.
    privateEvidence: String(values.privateEvidence || '').trim(),
  };
}
