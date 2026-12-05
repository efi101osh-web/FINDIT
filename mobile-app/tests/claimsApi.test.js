// Load the claim functions.
import { createClaim, getMyClaim, listMyClaims, withdrawClaim } from '../src/api/claimsApi';
// Load the report function (used to make a found report that belongs to me).
import { createItem } from '../src/api/itemsApi';
// Load the error type.
import { ApiError } from '../src/api/ApiError';

// A valid claim on the found keys (report s2, which is somebody else's).
const claim = { foundItemId: 's2', explanation: 'I lost these keys on Tuesday near the bench.', privateEvidence: 'The red tag says F-12 on the back.' };

// Tests for sending a claim.
describe('createClaim', () => {
  // Check that a claim is saved, is waiting, and moves the report on.
  test('saves the claim as waiting and moves the found item to "under verification"', async () => {
    // Send the claim.
    const saved = await createClaim(claim);
    expect(saved.status).toBe('PENDING');
    expect(saved.foundItem.id).toBe('s2');
    // The report is now being verified.
    expect(saved.foundItem.status).toBe('UNDER_VERIFICATION');
    // The owner's own words come back to the owner.
    expect(saved.explanation).toBe(claim.explanation);
    expect(saved.privateEvidence).toBe(claim.privateEvidence);
    // The request carried exactly the three fields.
    const sent = fakeServer.requests.find((request) => request.method === 'POST' && request.path === '/claims');
    expect(Object.keys(sent.body).sort()).toEqual(['explanation', 'foundItemId', 'privateEvidence']);
  });

  // Check that the server's field messages reach the screen.
  test('a short answer comes back as a 400 that names the boxes', async () => {
    // Send a claim with two short boxes.
    const failure = await createClaim({ ...claim, explanation: 'short', privateEvidence: 'tiny' }).catch((error) => error);
    expect(failure).toBeInstanceOf(ApiError);
    expect(failure.status).toBe(400);
    expect(failure.details.map((detail) => detail.field).sort()).toEqual(['explanation', 'privateEvidence']);
  });

  // Check the three refusals: your own item, an unknown item, and a second claim.
  test('refuses your own report (403), an unknown report (404) and a second waiting claim (409)', async () => {
    // Report s1 is the viewer's own lost report, so use their own found report instead.
    const mine = await createItem({
      reportType: 'FOUND', title: 'My own found thing', category: 'KEYS', colour: 'RED', description: 'Found by me, long enough.',
      generalLocation: 'LIBRARY', dateOccurred: new Date().toISOString().slice(0, 10), approximateTime: 'UNKNOWN',
    });
    // Claiming it is refused.
    expect((await createClaim({ ...claim, foundItemId: mine.id }).catch((error) => error)).status).toBe(403);
    // Claiming something that does not exist is refused.
    expect((await createClaim({ ...claim, foundItemId: 'nope' }).catch((error) => error)).status).toBe(404);
    // A lost report cannot be claimed either.
    expect((await createClaim({ ...claim, foundItemId: 's4' }).catch((error) => error)).status).toBe(404);
    // The first claim works; the second on the same item is refused.
    await createClaim(claim);
    const again = await createClaim(claim).catch((error) => error);
    expect(again.status).toBe(409);
    expect(again.message).toBe('You already have a claim on this item.');
  });

  // Check that an item that was already approved cannot be claimed.
  test('an item already approved for return cannot be claimed (409)', async () => {
    // Report s7 is approved for return.
    const failure = await createClaim({ ...claim, foundItemId: 's7' }).catch((error) => error);
    expect(failure.status).toBe(409);
    expect(failure.message).toBe('This item can no longer be claimed.');
  });
});

// Tests for listing and opening my claims.
describe('my claims', () => {
  // Check that the list never carries the private proof.
  test('the list carries the card and the status, but never the explanation or the proof', async () => {
    // Make a claim.
    await createClaim(claim);
    // List my claims.
    const { claims, meta } = await listMyClaims();
    expect(claims).toHaveLength(1);
    expect(claims[0].foundItem.title).toBe('Set of keys on a red lanyard');
    expect(claims[0]).not.toHaveProperty('explanation');
    expect(claims[0]).not.toHaveProperty('privateEvidence');
    expect(JSON.stringify(claims)).not.toContain('F-12');
    expect(meta.total).toBe(1);
  });

  // Check that one claim in full shows my own words.
  test('one claim in full shows my own explanation and proof', async () => {
    // Make a claim, then open it.
    const saved = await createClaim(claim);
    const opened = await getMyClaim(saved.id);
    expect(opened.explanation).toBe(claim.explanation);
    expect(opened.privateEvidence).toBe(claim.privateEvidence);
    // An id that is not mine reads as not found.
    expect((await getMyClaim('c999').catch((error) => error)).status).toBe(404);
  });
});

// Tests for withdrawing.
describe('withdrawClaim', () => {
  // Check that a waiting claim can be withdrawn and the report opens again.
  test('withdraws a waiting claim, and the report is open again', async () => {
    // Make a claim, then withdraw it.
    const saved = await createClaim(claim);
    const withdrawn = await withdrawClaim(saved.id);
    expect(withdrawn.status).toBe('WITHDRAWN');
    expect(withdrawn.foundItem.status).toBe('OPEN');
    // A second withdrawal is refused.
    expect((await withdrawClaim(saved.id).catch((error) => error)).status).toBe(409);
  });

  // Check that a decided claim cannot be withdrawn.
  test('an approved claim cannot be withdrawn', async () => {
    // Make a claim, then play the administrator and approve it.
    const saved = await createClaim(claim);
    fakeServer.decideClaim(saved.id, 'APPROVE', 'Collect it from the security office.');
    expect((await withdrawClaim(saved.id).catch((error) => error)).status).toBe(409);
    // The claimant sees the decision and the note.
    const opened = await getMyClaim(saved.id);
    expect(opened.status).toBe('APPROVED');
    expect(opened.reviewNote).toBe('Collect it from the security office.');
  });
});
