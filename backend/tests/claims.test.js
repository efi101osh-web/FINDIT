// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// The ownership-claim endpoints against a REAL MongoDB (run with `npm run test:db`).
// The claimant's side (/claims) and the administrator's review (/admin/claims).

// Load the report model, to read and set statuses straight in the database.
const Item = require('../src/models/Item');
// Load the claim model, to read claims straight from the database.
const Claim = require('../src/models/Claim');
// Load the test app builder.
const { makeTestApp } = require('./helpers/testConfig');
// Load the database test helpers.
const { describeWithDatabase, connectTestDatabase, cleanUpTestDatabase } = require('./helpers/database');
// Load the user helpers.
const { registerViaApi, createUserDirectly, loginViaApi } = require('./helpers/users');
// Load the report builders and request helpers.
const { validLost, validFound, createItem, call } = require('./helpers/items');

// A test app.
const app = makeTestApp();

// Text that must never reach anyone except the claimant and administrators.
const SECRET_PROOF = 'Blue tag says LAB-3 and one key is bent at the tip.';
// The explanation a claimant gives.
const EXPLANATION = 'I dropped my keys on the way out of the library on Friday.';
// The finder's private details and storage place (an administrator compares the proof with these).
const FINDER_DETAILS = 'Blue tag with the text LAB-3; one key is bent.';
// Where the finder keeps the item.
const STORAGE = 'Security Office, shelf B';

// Create an ordinary user through the real sign-up and return their login.
async function newUser(fullName) {
  // Sign up through the API.
  const r = await registerViaApi(app, { fullName });
  // Hand back what the tests need.
  return { token: r.token, id: r.data.user.id, fullName };
}
// Create an account with a chosen role straight in the database, log in, and return their login.
async function newStaff(role, fullName) {
  // Insert the account.
  const { email, password, user } = await createUserDirectly({ role, fullName });
  // Log in through the API.
  const login = await loginViaApi(app, email, password);
  // Hand back what the tests need.
  return { token: login.body.data.token, id: String(user._id), email, fullName };
}
// Create a found report as a user and return it.
const makeFound = async (user, overrides = {}) =>
  // Send the create request and take the report from the reply.
  (await createItem(app, user.token, validFound({ title: 'Set of keys with a blue tag', privateDetails: FINDER_DETAILS, privateStorageLocation: STORAGE, ...overrides }))).body.data.item;
// Send a claim as a user.
const claim = (user, foundItemId, body = {}) =>
  // Post it with a good explanation and proof unless the test says otherwise.
  call(app, 'post', '/claims', user.token).send({ foundItemId, explanation: EXPLANATION, privateEvidence: SECRET_PROOF, ...body });
// Read a report's status straight from the database.
const statusOf = async (id) => (await Item.findById(id)).status;

// An app whose claim limit is only two a day, to prove the limit works.
const strictApp = makeTestApp({}, { rateLimits: { globalMax: 1000000, loginFailuresMax: 1000000, registerMax: 1000000, uploadMax: 1000000, claimMax: 2 } });

// Tests for the claim endpoints.
describeWithDatabase('claims', () => {
  // The person who found the keys.
  let finder;
  // Two people who each say the keys are theirs.
  let alice;
  // The second claimant.
  let bola;
  // An administrator.
  let admin;
  // A recovery officer (staff, but not an administrator).
  let officer;

  // Create the accounts first.
  beforeAll(async () => {
    // Connect to a throwaway database.
    await connectTestDatabase();
    // The finder.
    finder = await newUser('Femi Finder');
    // The first claimant.
    alice = await newUser('Alice Owner');
    // The second claimant.
    bola = await newUser('Bola Owner');
    // The administrator.
    admin = await newStaff('admin', 'Ada Admin');
    // The officer.
    officer = await newStaff('recovery_officer', 'Rita Officer');
  });
  // Delete the test database at the end.
  afterAll(cleanUpTestDatabase);

  // ------------------------------------------------------------------------------------------

  // Making a claim.
  describe('making a claim', () => {
    // The normal case.
    it('starts the claim as PENDING and moves the found report to UNDER_VERIFICATION', async () => {
      // A new found report.
      const found = await makeFound(finder);
      // Alice claims it.
      const res = await claim(alice, found.id);
      // A claim was created.
      expect(res.status).toBe(201);
      // It starts pending.
      expect(res.body.data.claim.status).toBe('PENDING');
      // The writer sees her own explanation and proof.
      expect(res.body.data.claim.explanation).toBe(EXPLANATION);
      // And her own proof.
      expect(res.body.data.claim.privateEvidence).toBe(SECRET_PROOF);
      // The reply shows the report's new status.
      expect(res.body.data.claim.foundItem.status).toBe('UNDER_VERIFICATION');
      // The database agrees.
      expect(await statusOf(found.id)).toBe('UNDER_VERIFICATION');
    });

    // The shape of the request is strict.
    it('refuses short text, missing fields and fields the caller must not choose', async () => {
      // A new found report.
      const found = await makeFound(finder);
      // Too-short explanation.
      expect((await claim(alice, found.id, { explanation: 'mine' })).status).toBe(400);
      // Too-short proof.
      expect((await claim(alice, found.id, { privateEvidence: 'blue' })).status).toBe(400);
      // No report id.
      expect((await call(app, 'post', '/claims', alice.token).send({ explanation: EXPLANATION, privateEvidence: SECRET_PROOF })).status).toBe(400);
      // A bad report id.
      expect((await claim(alice, 'not-an-id')).status).toBe(400);
      // The caller may not choose the status.
      expect((await claim(alice, found.id, { status: 'APPROVED' })).status).toBe(400);
      // The caller may not choose who the claimant is.
      expect((await claim(alice, found.id, { claimantId: bola.id })).status).toBe(400);
      // The caller may not write the administrator's note.
      expect((await claim(alice, found.id, { reviewNote: 'Approved already' })).status).toBe(400);
      // None of those attempts created a claim or changed the report.
      expect(await Claim.countDocuments({ foundItemId: found.id })).toBe(0);
      // The report is still open.
      expect(await statusOf(found.id)).toBe('OPEN');
    });

    // Login is required.
    it('needs a login', async () => {
      // A new found report.
      const found = await makeFound(finder);
      // Try without a token.
      const res = await call(app, 'post', '/claims').send({ foundItemId: found.id, explanation: EXPLANATION, privateEvidence: SECRET_PROOF });
      // Refused.
      expect(res.status).toBe(401);
    });

    // Staff may not claim.
    it('refuses administrators and recovery officers', async () => {
      // A new found report.
      const found = await makeFound(finder);
      // An administrator tries.
      expect((await claim(admin, found.id)).status).toBe(403);
      // An officer tries.
      expect((await claim(officer, found.id)).status).toBe(403);
      // The report was not touched.
      expect(await statusOf(found.id)).toBe('OPEN');
    });

    // The claim service refuses staff by itself, even if a route let one through.
    it('refuses staff inside the claim service too (a second line of defence)', async () => {
      // Build the claim service on its own.
      const service = require('../src/services/claimService')({ items: {} });
      // An administrator and an officer, as the service would receive them from the login check.
      const staff = [{ _id: admin.id, role: 'admin' }, { _id: officer.id, role: 'recovery_officer' }];
      // Each one is refused with a 403 before anything is looked up.
      for (const person of staff) {
        // Try to claim.
        await expect(service.create(person, { foundItemId: '665f2a7e9b1d4a0012ab3502', explanation: EXPLANATION, privateEvidence: SECRET_PROOF })).rejects.toMatchObject({ status: 403 });
      }
    });

    // Nobody claims their own find.
    it('refuses a claim on your own found report', async () => {
      // A new found report.
      const found = await makeFound(finder);
      // The finder tries to claim it.
      const res = await claim(finder, found.id);
      // Refused.
      expect(res.status).toBe(403);
      // Nothing was created.
      expect(await Claim.countDocuments({ foundItemId: found.id })).toBe(0);
    });

    // Only found reports can be claimed.
    it('refuses lost reports, unknown reports and closed reports with 404', async () => {
      // A lost report.
      const lost = (await createItem(app, finder.token, validLost())).body.data.item;
      // Claiming it is refused.
      expect((await claim(alice, lost.id)).status).toBe(404);
      // A report id that does not exist.
      expect((await claim(alice, '665f2a7e9b1d4a0012ab3502')).status).toBe(404);
      // A closed found report looks as if it does not exist.
      const closed = await makeFound(finder);
      // Close it straight in the database.
      await Item.updateOne({ _id: closed.id }, { status: 'CLOSED' });
      // Claiming it is refused.
      expect((await claim(alice, closed.id)).status).toBe(404);
    });

    // A report that is already approved or returned cannot be claimed again.
    it('refuses a report that can no longer be claimed with 409', async () => {
      // Two found reports.
      const approved = await makeFound(finder);
      // The second one.
      const returned = await makeFound(finder);
      // Set their statuses straight in the database.
      await Item.updateOne({ _id: approved.id }, { status: 'APPROVED_FOR_RETURN' });
      // The second one has been handed back.
      await Item.updateOne({ _id: returned.id }, { status: 'RETURNED' });
      // Both claims are refused.
      expect((await claim(alice, approved.id)).status).toBe(409);
      // The second too.
      expect((await claim(alice, returned.id)).status).toBe(409);
    });

    // One waiting claim per person per report; other people may still claim.
    it('allows one waiting claim per person, and lets another person claim the same report', async () => {
      // A new found report.
      const found = await makeFound(finder);
      // Alice claims it.
      expect((await claim(alice, found.id)).status).toBe(201);
      // Alice again: refused.
      expect((await claim(alice, found.id)).status).toBe(409);
      // Bola claims the same report: allowed.
      expect((await claim(bola, found.id)).status).toBe(201);
      // Two claims exist, and the report is still under verification.
      expect(await Claim.countDocuments({ foundItemId: found.id })).toBe(2);
      // The report is under verification.
      expect(await statusOf(found.id)).toBe('UNDER_VERIFICATION');
    });
  });

  // Claims are limited per person per day.
  describe('the daily limit', () => {
    // The limit is counted per person.
    it('refuses a third claim in a day from the same person, but not from someone else', async () => {
      // Three found reports.
      const one = await makeFound(finder);
      // The second.
      const two = await makeFound(finder);
      // The third.
      const three = await makeFound(finder);
      // Send a claim through the strict app.
      const send = (user, id) => require('supertest')(strictApp).post('/api/v1/claims').set('Authorization', `Bearer ${user.token}`).send({ foundItemId: id, explanation: EXPLANATION, privateEvidence: SECRET_PROOF });
      // The first two are accepted.
      expect((await send(alice, one.id)).status).toBe(201);
      // The second.
      expect((await send(alice, two.id)).status).toBe(201);
      // The third is refused.
      expect((await send(alice, three.id)).status).toBe(429);
      // Someone else is not affected.
      expect((await send(bola, three.id)).status).toBe(201);
    });
  });

  // ------------------------------------------------------------------------------------------

  // Who may see the private proof.
  describe('privacy of the proof', () => {
    // The ids and tokens shared by these tests.
    let found;
    // Alice's claim.
    let aliceClaim;

    // One claim to look at.
    beforeAll(async () => {
      // A found report.
      found = await makeFound(finder);
      // Alice claims it.
      aliceClaim = (await claim(alice, found.id)).body.data.claim;
    });

    // The proof stays out of every list and every public view.
    it('never appears in lists, in report views, or for the finder', async () => {
      // The claimant's own list.
      const mine = await call(app, 'get', '/claims/mine', alice.token);
      // It worked.
      expect(mine.status).toBe(200);
      // The proof and the explanation are not in the list.
      expect(JSON.stringify(mine.body)).not.toContain(SECRET_PROOF);
      // The explanation is not in the list either.
      expect(JSON.stringify(mine.body)).not.toContain(EXPLANATION);
      // The report as a stranger sees it.
      const asBola = await call(app, 'get', `/items/${found.id}`, bola.token);
      // The proof is not in it.
      expect(JSON.stringify(asBola.body)).not.toContain(SECRET_PROOF);
      // The report as the finder sees it.
      const asFinder = await call(app, 'get', `/items/${found.id}`, finder.token);
      // The finder sees nothing of the claim.
      expect(JSON.stringify(asFinder.body)).not.toContain(SECRET_PROOF);
      // The finder does not see who claimed it either.
      expect(JSON.stringify(asFinder.body)).not.toContain('Alice Owner');
      // The public browse list.
      const browse = await call(app, 'get', '/items', bola.token);
      // The proof is not in it.
      expect(JSON.stringify(browse.body)).not.toContain(SECRET_PROOF);
      // The administrators' claim list.
      const queue = await call(app, 'get', '/admin/claims', admin.token);
      // It worked.
      expect(queue.status).toBe(200);
      // The proof and the explanation are not in the list.
      expect(JSON.stringify(queue.body)).not.toContain(SECRET_PROOF);
      // The explanation is not in it either.
      expect(JSON.stringify(queue.body)).not.toContain(EXPLANATION);
    });

    // The claimant can read their own claim in full.
    it('is shown to the claimant who wrote it', async () => {
      // Open the claim.
      const res = await call(app, 'get', `/claims/${aliceClaim.id}`, alice.token);
      // It worked.
      expect(res.status).toBe(200);
      // The proof is there.
      expect(res.body.data.claim.privateEvidence).toBe(SECRET_PROOF);
    });

    // Someone else's claim looks as if it does not exist.
    it('treats another person\'s claim as not found', async () => {
      // Bola tries to read Alice's claim.
      expect((await call(app, 'get', `/claims/${aliceClaim.id}`, bola.token)).status).toBe(404);
      // Bola tries to withdraw Alice's claim.
      expect((await call(app, 'patch', `/claims/${aliceClaim.id}/withdraw`, bola.token)).status).toBe(404);
      // The finder tries to read it.
      expect((await call(app, 'get', `/claims/${aliceClaim.id}`, finder.token)).status).toBe(404);
      // Alice's claim is unharmed.
      expect((await Claim.findById(aliceClaim.id)).status).toBe('PENDING');
    });

    // Bola's own list does not include Alice's claim.
    it('lists only my own claims', async () => {
      // Bola's list.
      const res = await call(app, 'get', '/claims/mine', bola.token);
      // It worked.
      expect(res.status).toBe(200);
      // Nothing of Alice's is in it.
      expect(res.body.data.map((row) => row.id)).not.toContain(aliceClaim.id);
    });

    // Staff accounts have no /claims access at all.
    it('is closed to the claimant routes for administrators', async () => {
      // An administrator is refused on the claimant routes.
      expect((await call(app, 'get', `/claims/${aliceClaim.id}`, admin.token)).status).toBe(403);
      // And on the list.
      expect((await call(app, 'get', '/claims/mine', admin.token)).status).toBe(403);
    });
  });

  // ------------------------------------------------------------------------------------------

  // Taking a claim back.
  describe('withdrawing', () => {
    // The last waiting claim goes: the report opens again.
    it('reopens the report when nobody else is waiting', async () => {
      // A found report with one claim.
      const found = await makeFound(finder);
      // Alice claims it.
      const made = (await claim(alice, found.id)).body.data.claim;
      // She withdraws it.
      const res = await call(app, 'patch', `/claims/${made.id}/withdraw`, alice.token);
      // It worked.
      expect(res.status).toBe(200);
      // The claim is withdrawn.
      expect(res.body.data.claim.status).toBe('WITHDRAWN');
      // The report is open again.
      expect(await statusOf(found.id)).toBe('OPEN');
      // Withdrawing twice is refused.
      expect((await call(app, 'patch', `/claims/${made.id}/withdraw`, alice.token)).status).toBe(409);
      // She may claim again afterwards.
      expect((await claim(alice, found.id)).status).toBe(201);
    });

    // Another claim is still waiting: the report stays under verification.
    it('keeps the report under verification when another claim is still waiting', async () => {
      // A found report with two claims.
      const found = await makeFound(finder);
      // Alice claims it.
      const first = (await claim(alice, found.id)).body.data.claim;
      // Bola claims it too.
      await claim(bola, found.id);
      // Alice withdraws.
      await call(app, 'patch', `/claims/${first.id}/withdraw`, alice.token);
      // The report is still under verification, because Bola is waiting.
      expect(await statusOf(found.id)).toBe('UNDER_VERIFICATION');
    });
  });

  // ------------------------------------------------------------------------------------------

  // The administrator's review.
  describe('administrator review', () => {
    // Only administrators may use /admin/claims.
    it('is closed to ordinary users and officers', async () => {
      // A user is refused.
      expect((await call(app, 'get', '/admin/claims', alice.token)).status).toBe(403);
      // An officer is refused.
      expect((await call(app, 'get', '/admin/claims', officer.token)).status).toBe(403);
      // No login is refused.
      expect((await call(app, 'get', '/admin/claims')).status).toBe(401);
      // A user cannot review.
      expect((await call(app, 'patch', '/admin/claims/665f2a7e9b1d4a0012ab3502/review', alice.token).send({ decision: 'APPROVE' })).status).toBe(403);
    });

    // The queue lists claims, and filters work.
    it('lists claims with the claimant\'s name, filtered by status', async () => {
      // A found report with a claim from Alice.
      const found = await makeFound(finder, { title: 'Queue test keys' });
      // Alice claims it.
      const made = (await claim(alice, found.id)).body.data.claim;
      // The pending claims.
      const res = await call(app, 'get', '/admin/claims?status=PENDING&limit=50', admin.token);
      // It worked.
      expect(res.status).toBe(200);
      // The claim is in the list, with the claimant's name and the report's card.
      const row = res.body.data.find((item) => item.id === made.id);
      // It was found.
      expect(row).toBeTruthy();
      // The claimant's name is shown.
      expect(row.claimant.fullName).toBe('Alice Owner');
      // The report's card is shown.
      expect(row.foundItem.title).toBe('Queue test keys');
      // Rejected claims are not in the pending list.
      expect((await call(app, 'get', '/admin/claims?status=REJECTED&limit=50', admin.token)).body.data.find((item) => item.id === made.id)).toBeUndefined();
      // A bad status is refused.
      expect((await call(app, 'get', '/admin/claims?status=NOPE', admin.token)).status).toBe(400);
    });

    // One claim in full, next to the finder's private details.
    it('shows the proof beside the finder\'s private details and contacts', async () => {
      // A found report and a claim.
      const found = await makeFound(finder);
      // Alice claims it.
      const made = (await claim(alice, found.id)).body.data.claim;
      // Bola waits too.
      await claim(bola, found.id);
      // Open the claim as an administrator.
      const res = await call(app, 'get', `/admin/claims/${made.id}`, admin.token);
      // It worked.
      expect(res.status).toBe(200);
      // The proof is there.
      expect(res.body.data.claim.privateEvidence).toBe(SECRET_PROOF);
      // The claimant's contact details are there.
      expect(res.body.data.claimant.email).toMatch(/@/);
      // The finder's private details are there for comparison.
      expect(res.body.data.foundItem.privateDetails).toBe(FINDER_DETAILS);
      // So is the storage place.
      expect(res.body.data.foundItem.privateStorageLocation).toBe(STORAGE);
      // And the finder's contact.
      expect(res.body.data.foundItem.reporter.fullName).toBe('Femi Finder');
      // One other claim is waiting.
      expect(res.body.data.otherActiveClaims).toBe(1);
      // An unknown claim is a 404.
      expect((await call(app, 'get', '/admin/claims/665f2a7e9b1d4a0012ab3502', admin.token)).status).toBe(404);
    });

    // Approving.
    it('approving moves the report to APPROVED_FOR_RETURN and rejects the other waiting claims', async () => {
      // A found report with two claims.
      const found = await makeFound(finder);
      // Alice claims it.
      const a = (await claim(alice, found.id)).body.data.claim;
      // Bola claims it.
      const b = (await claim(bola, found.id)).body.data.claim;
      // The administrator approves Alice with a pickup note.
      const res = await call(app, 'patch', `/admin/claims/${a.id}/review`, admin.token).send({ decision: 'APPROVE', note: 'Collect from the Security Office with your ID.' });
      // It worked.
      expect(res.status).toBe(200);
      // The claim is approved, and the reply names the report's new status.
      expect(res.body.data.claim.status).toBe('APPROVED');
      // The report's new status is in the reply.
      expect(res.body.data.itemStatus).toBe('APPROVED_FOR_RETURN');
      // The report is approved for return.
      expect(await statusOf(found.id)).toBe('APPROVED_FOR_RETURN');
      // Bola's claim was rejected, with an explanation he can read.
      const bolaView = await call(app, 'get', `/claims/${b.id}`, bola.token);
      // Rejected.
      expect(bolaView.body.data.claim.status).toBe('REJECTED');
      // With an explanation.
      expect(bolaView.body.data.claim.reviewNote).toMatch(/Another claim/);
      // Alice sees the pickup note.
      const aliceView = await call(app, 'get', `/claims/${a.id}`, alice.token);
      // Approved.
      expect(aliceView.body.data.claim.status).toBe('APPROVED');
      // With the note.
      expect(aliceView.body.data.claim.reviewNote).toBe('Collect from the Security Office with your ID.');
      // The decision is on record: who and when.
      const saved = await Claim.findById(a.id);
      // Who decided.
      expect(String(saved.reviewedBy)).toBe(admin.id);
      // When.
      expect(saved.reviewedAt).toBeInstanceOf(Date);
      // Deciding again is refused.
      expect((await call(app, 'patch', `/admin/claims/${a.id}/review`, admin.token).send({ decision: 'REJECT', note: 'Changed my mind' })).status).toBe(409);
      // Alice cannot withdraw an approved claim.
      expect((await call(app, 'patch', `/claims/${a.id}/withdraw`, alice.token)).status).toBe(409);
      // Nobody can claim it now.
      expect((await claim(bola, found.id)).status).toBe(409);
    });

    // Approving may be done without a note.
    it('allows an approval without a note', async () => {
      // A found report with a claim.
      const found = await makeFound(finder);
      // Alice claims it.
      const a = (await claim(alice, found.id)).body.data.claim;
      // Approve with no note.
      expect((await call(app, 'patch', `/admin/claims/${a.id}/review`, admin.token).send({ decision: 'APPROVE' })).status).toBe(200);
    });

    // Rejecting.
    it('rejecting needs a note, and reopens the report when nobody else is waiting', async () => {
      // A found report with one claim.
      const found = await makeFound(finder);
      // Alice claims it.
      const a = (await claim(alice, found.id)).body.data.claim;
      // Rejecting without a reason is refused.
      expect((await call(app, 'patch', `/admin/claims/${a.id}/review`, admin.token).send({ decision: 'REJECT' })).status).toBe(400);
      // Nothing changed.
      expect((await Claim.findById(a.id)).status).toBe('PENDING');
      // Rejecting with a reason works.
      const res = await call(app, 'patch', `/admin/claims/${a.id}/review`, admin.token).send({ decision: 'REJECT', note: 'The description does not match the item.' });
      // It worked.
      expect(res.status).toBe(200);
      // The claim is rejected.
      expect(res.body.data.claim.status).toBe('REJECTED');
      // The report is open again.
      expect(await statusOf(found.id)).toBe('OPEN');
      // The claimant reads the reason.
      expect((await call(app, 'get', `/claims/${a.id}`, alice.token)).body.data.claim.reviewNote).toBe('The description does not match the item.');
    });

    // Rejecting one of two claims leaves the report under verification.
    it('keeps the report under verification when another claim is still waiting', async () => {
      // A found report with two claims.
      const found = await makeFound(finder);
      // Alice claims it.
      const a = (await claim(alice, found.id)).body.data.claim;
      // Bola claims it.
      await claim(bola, found.id);
      // Reject Alice.
      await call(app, 'patch', `/admin/claims/${a.id}/review`, admin.token).send({ decision: 'REJECT', note: 'Not a match.' });
      // Bola is still waiting.
      expect(await statusOf(found.id)).toBe('UNDER_VERIFICATION');
    });

    // The decision can only be one of two choices, and nothing else may be sent.
    it('accepts only APPROVED or REJECTED and no other fields', async () => {
      // A found report with a claim.
      const found = await makeFound(finder);
      // Alice claims it.
      const a = (await claim(alice, found.id)).body.data.claim;
      // A decision that is not allowed.
      expect((await call(app, 'patch', `/admin/claims/${a.id}/review`, admin.token).send({ decision: 'WITHDRAWN' })).status).toBe(400);
      // A field that is not accepted.
      expect((await call(app, 'patch', `/admin/claims/${a.id}/review`, admin.token).send({ decision: 'APPROVE', status: 'APPROVED' })).status).toBe(400);
      // Nothing changed.
      expect((await Claim.findById(a.id)).status).toBe('PENDING');
    });

    // The report was closed while the claim waited.
    it('cannot approve a claim on a report that is no longer under verification', async () => {
      // A found report with a claim.
      const found = await makeFound(finder);
      // Alice claims it.
      const a = (await claim(alice, found.id)).body.data.claim;
      // An administrator closes the report.
      await Item.updateOne({ _id: found.id }, { status: 'CLOSED' });
      // Approving is refused.
      expect((await call(app, 'patch', `/admin/claims/${a.id}/review`, admin.token).send({ decision: 'APPROVE' })).status).toBe(409);
      // The claim is still waiting.
      expect((await Claim.findById(a.id)).status).toBe('PENDING');
    });

    // The overview counts the claims.
    it('shows the number of waiting claims in the overview', async () => {
      // Ask for the overview.
      const res = await call(app, 'get', '/admin/overview', admin.token);
      // It worked.
      expect(res.status).toBe(200);
      // The waiting count matches the database.
      expect(res.body.data.claims.waiting).toBe(await Claim.countDocuments({ status: { $in: ['PENDING', 'UNDER_REVIEW', 'NEEDS_MORE_INFORMATION'] } }));
      // The total matches too.
      expect(res.body.data.claims.total).toBe(await Claim.countDocuments());
    });
  });
});
