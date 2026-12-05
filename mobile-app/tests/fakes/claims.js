// THE PRETEND SERVER'S CLAIMS, used only by the tests. It follows the real server's rules
// (backend/src/services/claimService.js, documentation/DECISIONS.md D-051): who may claim what, the
// private proof never appears in a list, one waiting claim per person per item, and the item's status
// moves with the claim. tests/claimsApi.test.js runs the app's real code against it.

// Load the error type.
import { ApiError } from './httpFail';
// Load the stored reports (a claim changes the status of the report it is about).
import { allRecords } from './store';

// The report statuses in which a found item can still be claimed.
const CLAIMABLE = ['OPEN', 'POTENTIAL_MATCH', 'UNDER_VERIFICATION'];
// The claim statuses that count as "still waiting".
const ACTIVE = ['PENDING', 'UNDER_REVIEW', 'NEEDS_MORE_INFORMATION'];
// The only fields a claim may be sent with.
const ALLOWED = ['foundItemId', 'explanation', 'privateEvidence'];
// The public fields of a report that appear on a claim (the same card the lists use).
const CARD_KEYS = ['id', 'reportType', 'title', 'category', 'colour', 'generalLocation', 'locationDetail', 'dateOccurred', 'status', 'image', 'isMine', 'createdAt'];

// The current time as text.
const nowIso = () => new Date().toISOString();

// Build the error the real server sends for a rejected form.
const invalid = (details) => new ApiError('Some fields are invalid.', { status: 400, code: 'VALIDATION_ERROR', details });

// Check one text box the way the server does; return a message, or nothing when it is fine.
function textProblem(label, value, max) {
  // Missing or not text.
  if (typeof value !== 'string') return `${label} is required.`;
  // Tidy the text.
  const text = value.trim();
  // Too short.
  if (text.length < 10) return `${label} must be at least 10 characters.`;
  // Too long.
  if (text.length > max) return `${label} must be at most ${max} characters.`;
  // Fine.
  return null;
}

// Start a new, empty set of pretend claims.
export function createClaims() {
  // Every claim sent so far (the proof is kept here, but never put in a list).
  const claims = [];
  // A counter for new claim ids.
  let counter = 0;

  // Find a stored report by id.
  const record = (id) => allRecords().find((candidate) => candidate.id === id);
  // The public card for a report (or null when it no longer exists).
  const card = (reportId) => {
    // Find the report.
    const found = record(reportId);
    // Copy only the public card fields.
    return found ? Object.fromEntries(CARD_KEYS.map((key) => [key, found[key]])) : null;
  };

  // The claim as it appears in a list: no explanation and no proof.
  const summary = (claim) => ({
    id: claim.id,
    status: claim.status,
    foundItem: card(claim.foundItemId),
    reviewNote: claim.reviewNote,
    reviewedAt: claim.reviewedAt,
    createdAt: claim.createdAt,
    updatedAt: claim.updatedAt,
  });
  // The claim in full, for the person who made it.
  const detail = (claim) => ({ ...summary(claim), explanation: claim.explanation, privateEvidence: claim.privateEvidence });

  // Find one of the viewer's own claims, or say that it does not exist.
  function mineById(me, id) {
    // Look for it.
    const claim = claims.find((candidate) => candidate.id === id && candidate.claimantId === me.id);
    // Someone else's claim is the same as no claim.
    if (!claim) throw new ApiError('Claim not found.', { status: 404, code: 'NOT_FOUND' });
    // Return it.
    return claim;
  }

  // Put a report back to open when nobody is waiting on it any more.
  function reopenIfNobodyWaiting(reportId) {
    // Find the report.
    const found = record(reportId);
    // Only a report that is under verification is put back.
    if (!found || found.status !== 'UNDER_VERIFICATION') return;
    // Is anyone still waiting?
    const waiting = claims.some((claim) => claim.foundItemId === reportId && ACTIVE.includes(claim.status));
    // Nobody: open again.
    if (!waiting) found.status = 'OPEN';
  }

  // What the pretend server offers.
  return {
    // Every claim (for tests that look inside).
    claims,

    // Send a new claim.
    create(me, body) {
      // Find fields that are not allowed.
      const extra = Object.keys(body).filter((key) => !ALLOWED.includes(key));
      // Refuse them.
      if (extra.length > 0) throw invalid(extra.map((field) => ({ field, message: 'This field is not accepted.' })));
      // Check the two text boxes.
      const problems = [
        { field: 'explanation', message: textProblem('Explanation', body.explanation, 1000) },
        { field: 'privateEvidence', message: textProblem('Private evidence', body.privateEvidence, 2000) },
      ].filter((problem) => problem.message);
      // Refuse the form when something is wrong.
      if (problems.length > 0) throw invalid(problems);
      // Find the report; it must exist and be a found report.
      const found = record(body.foundItemId);
      // Not found: say so.
      if (!found || found.reportType !== 'FOUND') throw new ApiError('Found report not found.', { status: 404, code: 'NOT_FOUND' });
      // You cannot claim your own report.
      if (found.isMine) throw new ApiError('You cannot claim an item you reported yourself.', { status: 403, code: 'FORBIDDEN' });
      // Only an item that is still waiting for its owner can be claimed.
      if (!CLAIMABLE.includes(found.status)) throw new ApiError('This item can no longer be claimed.', { status: 409, code: 'CONFLICT' });
      // One waiting claim per person per item.
      if (claims.some((claim) => claim.claimantId === me.id && claim.foundItemId === found.id && ACTIVE.includes(claim.status))) {
        // Refuse and say why.
        throw new ApiError('You already have a claim on this item.', { status: 409, code: 'CONFLICT' });
      }
      // Count another claim.
      counter += 1;
      // Take the time.
      const now = nowIso();
      // Build the claim.
      const claim = {
        id: `c${counter}`,
        claimantId: me.id,
        foundItemId: found.id,
        status: 'PENDING',
        explanation: body.explanation.trim(),
        privateEvidence: body.privateEvidence.trim(),
        reviewNote: null,
        reviewedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      // Keep it.
      claims.push(claim);
      // The report is now being verified.
      if (['OPEN', 'POTENTIAL_MATCH'].includes(found.status)) found.status = 'UNDER_VERIFICATION';
      // Reply with the claim in full.
      return detail(claim);
    },

    // List the viewer's own claims, newest first, with no proof.
    listMine(me) {
      // Pick the viewer's claims and put the newest first.
      const mine = claims.filter((claim) => claim.claimantId === me.id).reverse();
      // Return them with paging details.
      return { data: mine.map(summary), meta: { page: 1, limit: 20, total: mine.length, totalPages: Math.ceil(mine.length / 20) } };
    },

    // One of the viewer's own claims in full.
    getMine(me, id) {
      // Find it and show it.
      return detail(mineById(me, id));
    },

    // Take a claim back while it is still waiting.
    withdraw(me, id) {
      // Find it.
      const claim = mineById(me, id);
      // Only a waiting claim can be withdrawn.
      if (claim.status !== 'PENDING') throw new ApiError('This claim can no longer be withdrawn.', { status: 409, code: 'CONFLICT' });
      // Mark it withdrawn.
      claim.status = 'WITHDRAWN';
      // Note the time.
      claim.updatedAt = nowIso();
      // The report may be open again.
      reopenIfNobodyWaiting(claim.foundItemId);
      // Reply with the claim in full.
      return detail(claim);
    },

    /** What an administrator's decision does (tests call this to play the administrator's part). */
    decide(id, decision, note) {
      // Find the claim.
      const claim = claims.find((candidate) => candidate.id === id);
      // Record the decision.
      claim.status = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
      // Keep the note.
      claim.reviewNote = note || null;
      // Note when.
      claim.reviewedAt = nowIso();
      // Note the time of the change.
      claim.updatedAt = claim.reviewedAt;
      // An approval moves the report on; a rejection may open it again.
      if (decision === 'APPROVE') record(claim.foundItemId).status = 'APPROVED_FOR_RETURN';
      else reopenIfNobodyWaiting(claim.foundItemId);
    },
  };
}
