// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// The administrator endpoints against a REAL MongoDB (run with `npm run test:db`).
// Test IDs refer to documentation/TEST_PLAN.md (T-ADM-01 to T-ADM-04).

// Load the database library.
const mongoose = require('mongoose');
// Load the report model.
const Item = require('../src/models/Item');
// Load the account model.
const User = require('../src/models/User');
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
// Read reports straight from the database, bypassing the API.
const rawItems = () => mongoose.connection.collection('items');

// Create a new ordinary user through the real sign-up and return their login.
async function newUser(overrides) {
  // Sign up through the API.
  const r = await registerViaApi(app, overrides);
  // Hand back what the tests need.
  return { token: r.token, id: r.data.user.id, email: r.body.email, fullName: r.body.fullName };
}
// Create an account with a chosen role straight in the database, log in, and return their login.
async function newStaff(role, fullName) {
  // Insert the account.
  const { email, password, user } = await createUserDirectly({ role, fullName });
  // Log in through the API.
  const login = await loginViaApi(app, email, password);
  // Hand back what the tests need.
  return { token: login.body.data.token, id: String(user._id), email, fullName: user.fullName };
}
// Create a report as a user and return it.
const makeItem = async (user, body = validLost()) => (await createItem(app, user.token, body)).body.data.item;
// Set a report's status directly in the database.
const setStatus = (id, status) => Item.updateOne({ _id: id }, { status });

// Private text that must never appear in the administrators' LIST of reports.
const SECRET_DETAILS = 'Scratch on the left earcup; blue sticker inside the case.';

// Tests for the administrator endpoints.
describeWithDatabase('administrator endpoints', () => {
  // The administrator who does most of the work.
  let admin;
  // A second administrator, so one can act on the other.
  let admin2;
  // The owner of the reports.
  let owner;
  // Another ordinary user.
  let other;
  // A recovery officer (staff, but not an administrator).
  let officer;
  // The reports made in setup: a lost one, a found one.
  let lost;
  // The found report.
  let found;

  // Create the test accounts and two reports first.
  beforeAll(async () => {
    // Connect to a throwaway database.
    await connectTestDatabase();
    // The first administrator.
    admin = await newStaff('admin', 'Ada Admin');
    // The second administrator.
    admin2 = await newStaff('admin', 'Bola Admin');
    // The report owner, with a name the search tests can look for.
    owner = await newUser({ fullName: 'Amina Yusuf' });
    // Another ordinary user.
    other = await newUser({ fullName: 'Chidi Obi' });
    // The recovery officer.
    officer = await newStaff('recovery_officer', 'Rita Officer');
    // A lost report with a private detail.
    lost = await makeItem(owner, validLost({ privateDetails: SECRET_DETAILS }));
    // A found report.
    found = await makeItem(other, validFound({ title: 'Calculator in blue case' }));
  });
  // Delete the test database at the end.
  afterAll(cleanUpTestDatabase);

  // ------------------------------------------------------------------------------------------

  // The overview runs first, while the data is still exactly what the setup made.
  describe('overview (T-ADM-02)', () => {
    // The numbers match what is really in the database.
    it('counts users and reports, and lists the newest reports', async () => {
      // Ask for the overview as an administrator.
      const res = await call(app, 'get', '/admin/overview', admin.token);
      // It worked.
      expect(res.status).toBe(200);
      // Five accounts were made in setup, all active.
      expect(res.body.data.users).toEqual({ total: 5, active: 5, suspended: 0 });
      // One lost and one found report, both still active.
      expect(res.body.data.items.lost).toEqual({ total: 1, active: 1 });
      // The found report counts the same way.
      expect(res.body.data.items.found).toEqual({ total: 1, active: 1 });
      // Both reports are OPEN and every other status is listed with a zero.
      expect(res.body.data.items.byStatus).toEqual({ OPEN: 2, POTENTIAL_MATCH: 0, UNDER_VERIFICATION: 0, APPROVED_FOR_RETURN: 0, RETURNED: 0, CLOSED: 0 });
      // The two newest reports are listed, newest first.
      expect(res.body.data.recentItems.map((row) => row.id)).toEqual([found.id, lost.id]);
    });

    // Suspended accounts and closed reports change the numbers.
    it('follows changes: a suspended account and a closed report', async () => {
      // Make a third report and close it straight in the database.
      const extra = await makeItem(owner, validLost({ title: 'Grey umbrella' }));
      // Close it.
      await setStatus(extra.id, 'CLOSED');
      // Suspend the other ordinary user.
      await User.updateOne({ _id: other.id }, { accountStatus: 'SUSPENDED' });
      // Ask for the overview again.
      const res = await call(app, 'get', '/admin/overview', admin.token);
      // One account is now suspended.
      expect(res.body.data.users).toEqual({ total: 5, active: 4, suspended: 1 });
      // The lost total grew but the active count did not.
      expect(res.body.data.items.lost).toEqual({ total: 2, active: 1 });
      // The closed report appears in the chart numbers.
      expect(res.body.data.items.byStatus.CLOSED).toBe(1);
      // Put the data back as it was, so later tests start from the same place.
      await User.updateOne({ _id: other.id }, { accountStatus: 'ACTIVE' });
      // Remove the extra report.
      await rawItems().deleteOne({ _id: new mongoose.Types.ObjectId(extra.id) });
    });
  });

  // ------------------------------------------------------------------------------------------

  // Who may use the admin routes at all.
  describe('who may use /admin (T-ADM-01)', () => {
    // Every admin route, as [method, path, body].
    const routes = () => [
      ['get', '/admin/overview'],
      ['get', '/admin/items'],
      ['patch', `/admin/items/${lost.id}/status`, { status: 'CLOSED', note: 'Duplicate.' }],
      ['get', '/admin/users'],
      ['patch', `/admin/users/${other.id}`, { accountStatus: 'SUSPENDED' }],
    ];

    // Without a login, every route says 401.
    it('refuses a caller who is not logged in', async () => {
      // Try each route.
      for (const [method, path, body] of routes()) {
        // Send it with no token.
        const res = await call(app, method, path).send(body);
        // Not logged in.
        expect([method, path, res.status]).toEqual([method, path, 401]);
      }
    });

    // An ordinary user is refused on every route.
    it('refuses an ordinary user with 403', async () => {
      // Try each route.
      for (const [method, path, body] of routes()) {
        // Send it as a regular user.
        const res = await call(app, method, path, owner.token).send(body);
        // Logged in, but not allowed.
        expect([method, path, res.status, res.body.error.code]).toEqual([method, path, 403, 'FORBIDDEN']);
      }
    });

    // A recovery officer is staff but not an administrator, so is refused too.
    it('refuses a recovery officer with 403', async () => {
      // Try each route.
      for (const [method, path, body] of routes()) {
        // Send it as a recovery officer.
        const res = await call(app, method, path, officer.token).send(body);
        // Not allowed.
        expect([method, path, res.status]).toEqual([method, path, 403]);
      }
    });

    // Nothing changed from all those refused attempts.
    it('changed nothing while refusing', async () => {
      // The report is still open.
      expect((await rawItems().findOne({ _id: new mongoose.Types.ObjectId(lost.id) })).status).toBe('OPEN');
      // The account is still active.
      expect((await User.findById(other.id)).accountStatus).toBe('ACTIVE');
    });

    // A user cannot make themselves an administrator, which is the most important check here.
    it('does not let an ordinary user promote themselves', async () => {
      // Try to make the owner an administrator, as the owner.
      const res = await call(app, 'patch', `/admin/users/${owner.id}`, owner.token).send({ role: 'admin' });
      // Refused.
      expect(res.status).toBe(403);
      // And the role in the database is unchanged.
      expect((await User.findById(owner.id)).role).toBe('user');
    });

    // The role is read from the database on each request, so a demoted administrator loses access at once.
    it('stops working for an administrator who was demoted', async () => {
      // Make a temporary administrator.
      const temp = await newStaff('admin', 'Temp Admin');
      // They can use the admin routes.
      expect((await call(app, 'get', '/admin/overview', temp.token)).status).toBe(200);
      // Demote them straight in the database.
      await User.updateOne({ _id: temp.id }, { role: 'user' });
      // The same token is now refused.
      expect((await call(app, 'get', '/admin/overview', temp.token)).status).toBe(403);
    });
  });

  // ------------------------------------------------------------------------------------------

  // The list of every report.
  describe('GET /admin/items', () => {
    // Administrators see everything, with the writer's name.
    it('lists every report with the writer, and no private fields', async () => {
      // Ask for the list.
      const res = await call(app, 'get', '/admin/items', admin.token);
      // It worked.
      expect(res.status).toBe(200);
      // Both reports are there, newest first.
      expect(res.body.data.map((row) => row.id)).toEqual([found.id, lost.id]);
      // The writer's id and name are shown.
      expect(res.body.data[1].reporter).toEqual({ id: owner.id, fullName: 'Amina Yusuf' });
      // Paging details are included.
      expect(res.body.meta).toEqual({ page: 1, limit: 20, total: 2, totalPages: 1 });
      // The raw text of the reply has no private details, email, phone number or password.
      const text = JSON.stringify(res.body);
      // No private details.
      expect(text).not.toContain(SECRET_DETAILS);
      // No email addresses.
      expect(text).not.toContain(owner.email);
      // No raw writer id field.
      expect(text).not.toContain('reporterId');
    });

    // A closed report is only visible here, never in the public list.
    it('includes closed reports and can filter for them', async () => {
      // Close the found report straight in the database.
      await setStatus(found.id, 'CLOSED');
      // The administrator can filter for closed reports.
      const closed = await call(app, 'get', '/admin/items?status=CLOSED', admin.token);
      // Only the found report is listed.
      expect(closed.body.data.map((row) => row.id)).toEqual([found.id]);
      // The public browse list does not show it.
      const publicList = await call(app, 'get', '/items', owner.token);
      // It is absent from the public list.
      expect(publicList.body.data.map((row) => row.id)).not.toContain(found.id);
      // Open it again for the next tests.
      await setStatus(found.id, 'OPEN');
    });

    // Filtering by type and searching by words.
    it('filters by type and searches the public words', async () => {
      // Only found reports.
      const onlyFound = await call(app, 'get', '/admin/items?reportType=FOUND', admin.token);
      // Just the found one.
      expect(onlyFound.body.data.map((row) => row.id)).toEqual([found.id]);
      // A search for part of the title.
      const search = await call(app, 'get', '/admin/items?q=calculator', admin.token);
      // Finds the found report.
      expect(search.body.data.map((row) => row.id)).toEqual([found.id]);
      // A search for words that only appear in the PRIVATE details finds nothing.
      const secret = await call(app, 'get', '/admin/items?q=earcup', admin.token);
      // Nothing found: private text is never searched.
      expect(secret.body.data).toEqual([]);
    });

    // Special characters in the search are plain letters, not a pattern.
    it('treats search characters as plain text', async () => {
      // A pattern that would match everything if it were not escaped.
      const res = await call(app, 'get', '/admin/items?q=.*', admin.token);
      // It matched nothing.
      expect(res.body.data).toEqual([]);
    });

    // Paging works and the options are checked.
    it('pages the results and refuses unknown options', async () => {
      // One report per page.
      const page2 = await call(app, 'get', '/admin/items?limit=1&page=2', admin.token);
      // The second page holds the older report.
      expect(page2.body.data.map((row) => row.id)).toEqual([lost.id]);
      // The paging details say there are two pages.
      expect(page2.body.meta).toEqual({ page: 2, limit: 1, total: 2, totalPages: 2 });
      // An option that is not allowed is refused.
      expect((await call(app, 'get', '/admin/items?role=admin', admin.token)).status).toBe(400);
      // A status that does not exist is refused.
      expect((await call(app, 'get', '/admin/items?status=GONE', admin.token)).status).toBe(400);
    });
  });

  // ------------------------------------------------------------------------------------------

  // Closing and reopening reports.
  describe('PATCH /admin/items/:id/status', () => {
    // Closing needs a reason.
    it('refuses to close without a note', async () => {
      // Try to close with no note.
      const res = await call(app, 'patch', `/admin/items/${lost.id}/status`, admin.token).send({ status: 'CLOSED' });
      // The note is required.
      expect(res.status).toBe(400);
      // The problem is pointed at the note.
      expect(res.body.error.details[0].field).toBe('note');
    });

    // A normal close, then what the owner and the public see.
    it('closes a report and records the reason', async () => {
      // Close the lost report.
      const res = await call(app, 'patch', `/admin/items/${lost.id}/status`, admin.token).send({ status: 'CLOSED', note: 'Duplicate report.' });
      // It worked.
      expect(res.status).toBe(200);
      // It is closed.
      expect(res.body.data.item.status).toBe('CLOSED');
      // The reason is kept and shown in the full administrator view.
      expect(res.body.data.item.closeReason).toBe('Duplicate report.');
      // The time it was closed is recorded.
      expect(res.body.data.item.closedAt).toEqual(expect.any(String));
      // The administrator view includes the writer's contact details.
      expect(res.body.data.item.reporter.email).toBe(owner.email);
      // The owner sees it as closed in their own list.
      const mine = await call(app, 'get', '/items/mine', owner.token);
      // Closed.
      expect(mine.body.data.find((row) => row.id === lost.id).status).toBe('CLOSED');
      // Another user can no longer see it at all.
      expect((await call(app, 'get', `/items/${lost.id}`, other.token)).status).toBe(404);
    });

    // Closing twice is a clash.
    it('refuses to close a report that is already closed', async () => {
      // Try to close it again.
      const res = await call(app, 'patch', `/admin/items/${lost.id}/status`, admin.token).send({ status: 'CLOSED', note: 'Again.' });
      // Not allowed from CLOSED.
      expect(res.status).toBe(409);
      // The standard code.
      expect(res.body.error.code).toBe('INVALID_STATE_TRANSITION');
    });

    // Reopening brings the report back and clears the old close details.
    it('opens a closed report again and forgets the close details', async () => {
      // Reopen it.
      const res = await call(app, 'patch', `/admin/items/${lost.id}/status`, admin.token).send({ status: 'OPEN' });
      // It worked.
      expect(res.status).toBe(200);
      // It is open again.
      expect(res.body.data.item.status).toBe('OPEN');
      // The close reason is gone from the reply.
      expect(res.body.data.item.closeReason).toBeNull();
      // And from the database.
      const row = await rawItems().findOne({ _id: new mongoose.Types.ObjectId(lost.id) });
      // No close time or reason is stored.
      expect([row.status, row.closedAt, row.closeReason]).toEqual(['OPEN', undefined, undefined]);
      // Everyone can see it again.
      expect((await call(app, 'get', `/items/${lost.id}`, other.token)).status).toBe(200);
    });

    // Opening a report that is already open is a clash.
    it('refuses to open a report that is not closed', async () => {
      // Try to open an open report.
      const res = await call(app, 'patch', `/admin/items/${lost.id}/status`, admin.token).send({ status: 'OPEN' });
      // Not allowed.
      expect(res.status).toBe(409);
    });

    // A returned report is finished; an administrator cannot close it.
    it('refuses to close a returned report', async () => {
      // Mark the found report as returned.
      await setStatus(found.id, 'RETURNED');
      // Try to close it.
      const res = await call(app, 'patch', `/admin/items/${found.id}/status`, admin.token).send({ status: 'CLOSED', note: 'Tidy up.' });
      // Not allowed.
      expect(res.status).toBe(409);
      // Put it back.
      await setStatus(found.id, 'OPEN');
    });

    // Taking an approved return back needs a reason.
    it('needs a note to cancel an approved return, and then works', async () => {
      // Pretend a claim was approved.
      await setStatus(found.id, 'APPROVED_FOR_RETURN');
      // Without a note.
      const bad = await call(app, 'patch', `/admin/items/${found.id}/status`, admin.token).send({ status: 'OPEN' });
      // Refused.
      expect(bad.status).toBe(400);
      // With a note.
      const good = await call(app, 'patch', `/admin/items/${found.id}/status`, admin.token).send({ status: 'OPEN', note: 'Claimant did not come.' });
      // It worked.
      expect(good.status).toBe(200);
      // And the report is open.
      expect(good.body.data.item.status).toBe('OPEN');
    });

    // An administrator may close a found item that is mid-claim.
    it('closes a found report that is under verification', async () => {
      // Pretend a claim is being checked.
      await setStatus(found.id, 'UNDER_VERIFICATION');
      // Close it.
      const res = await call(app, 'patch', `/admin/items/${found.id}/status`, admin.token).send({ status: 'CLOSED', note: 'Claim withdrawn.' });
      // It worked.
      expect(res.status).toBe(200);
      // Open it again for the next tests.
      await setStatus(found.id, 'OPEN');
    });

    // Bad input.
    it('refuses bad input', async () => {
      // A status an administrator cannot choose by hand.
      expect((await call(app, 'patch', `/admin/items/${lost.id}/status`, admin.token).send({ status: 'RETURNED' })).status).toBe(400);
      // An extra field.
      expect((await call(app, 'patch', `/admin/items/${lost.id}/status`, admin.token).send({ status: 'OPEN', title: 'Hacked' })).status).toBe(400);
      // A badly formed id.
      expect((await call(app, 'patch', '/admin/items/not-an-id/status', admin.token).send({ status: 'OPEN' })).status).toBe(400);
      // An id that matches nothing.
      expect((await call(app, 'patch', `/admin/items/${new mongoose.Types.ObjectId()}/status`, admin.token).send({ status: 'OPEN' })).status).toBe(404);
    });
  });

  // ------------------------------------------------------------------------------------------

  // The list of accounts.
  describe('GET /admin/users', () => {
    // Every account, safe fields only.
    it('lists accounts without any password information', async () => {
      // Ask for the list.
      const res = await call(app, 'get', '/admin/users', admin.token);
      // It worked.
      expect(res.status).toBe(200);
      // Every account made in setup is there (plus any made by earlier tests).
      expect(res.body.meta.total).toBeGreaterThanOrEqual(5);
      // The raw text has no password hash.
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$2[aby]\$/);
      // Each account carries a role and a status.
      expect(res.body.data[0]).toEqual(expect.objectContaining({ id: expect.any(String), role: expect.any(String), accountStatus: expect.any(String) }));
    });

    // Filtering and searching.
    it('filters by role and status, and searches name or email', async () => {
      // Only administrators.
      const admins = await call(app, 'get', '/admin/users?role=admin', admin.token);
      // Every row is an administrator.
      expect(admins.body.data.every((user) => user.role === 'admin')).toBe(true);
      // Both administrators are there.
      expect(admins.body.data.map((user) => user.id)).toEqual(expect.arrayContaining([admin.id, admin2.id]));
      // A search for part of a name.
      const byName = await call(app, 'get', '/admin/users?q=amina', admin.token);
      // Finds the owner only.
      expect(byName.body.data.map((user) => user.id)).toEqual([owner.id]);
      // A search for part of an email address.
      const byEmail = await call(app, 'get', `/admin/users?q=${encodeURIComponent(other.email.slice(0, 12))}`, admin.token);
      // Finds the other user.
      expect(byEmail.body.data.map((user) => user.id)).toContain(other.id);
      // Special characters are plain text.
      expect((await call(app, 'get', '/admin/users?q=.*', admin.token)).body.data).toEqual([]);
      // Nobody is suspended yet.
      expect((await call(app, 'get', '/admin/users?accountStatus=SUSPENDED', admin.token)).body.data).toEqual([]);
    });

    // The options are checked.
    it('refuses unknown options and values', async () => {
      // A role that does not exist.
      expect((await call(app, 'get', '/admin/users?role=boss', admin.token)).status).toBe(400);
      // An option that is not allowed.
      expect((await call(app, 'get', '/admin/users?sort=name', admin.token)).status).toBe(400);
    });
  });

  // ------------------------------------------------------------------------------------------

  // Suspending, reactivating and changing roles.
  describe('PATCH /admin/users/:id', () => {
    // Suspending cuts off the person at once, even though their token is still valid.
    it('suspends an account, blocks their old login, and can reactivate them', async () => {
      // Suspend the other user.
      const res = await call(app, 'patch', `/admin/users/${other.id}`, admin.token).send({ accountStatus: 'SUSPENDED' });
      // It worked.
      expect(res.status).toBe(200);
      // The reply shows the new status.
      expect(res.body.data.user.accountStatus).toBe('SUSPENDED');
      // Their existing token is refused on the very next request.
      const blocked = await call(app, 'get', '/items', other.token);
      // Suspended.
      expect([blocked.status, blocked.body.error.code]).toEqual([403, 'ACCOUNT_SUSPENDED']);
      // They cannot log in again either.
      expect((await loginViaApi(app, other.email)).status).toBe(403);
      // Reactivate them.
      const back = await call(app, 'patch', `/admin/users/${other.id}`, admin.token).send({ accountStatus: 'ACTIVE' });
      // It worked.
      expect(back.body.data.user.accountStatus).toBe('ACTIVE');
      // The same token works again.
      expect((await call(app, 'get', '/items', other.token)).status).toBe(200);
    });

    // A role change takes effect at once.
    it('changes a role', async () => {
      // Make the other user a recovery officer.
      const res = await call(app, 'patch', `/admin/users/${other.id}`, admin.token).send({ role: 'recovery_officer' });
      // It worked.
      expect(res.body.data.user.role).toBe('recovery_officer');
      // They still cannot use the admin routes.
      expect((await call(app, 'get', '/admin/overview', other.token)).status).toBe(403);
      // Put them back to a normal user.
      await call(app, 'patch', `/admin/users/${other.id}`, admin.token).send({ role: 'user' });
    });

    // An administrator can act on another administrator, but never on themselves.
    it('lets one administrator suspend another', async () => {
      // A temporary administrator to act on.
      const temp = await newStaff('admin', 'Temp Two');
      // The first administrator suspends them.
      const res = await call(app, 'patch', `/admin/users/${temp.id}`, admin.token).send({ accountStatus: 'SUSPENDED' });
      // It worked.
      expect(res.status).toBe(200);
      // The suspended administrator is locked out.
      expect((await call(app, 'get', '/admin/overview', temp.token)).status).toBe(403);
    });

    // The rule that also protects the last administrator (T-ADM-03 and T-ADM-04).
    it('refuses when an administrator changes their own account', async () => {
      // Try to suspend themselves.
      const suspend = await call(app, 'patch', `/admin/users/${admin.id}`, admin.token).send({ accountStatus: 'SUSPENDED' });
      // Refused.
      expect([suspend.status, suspend.body.error.code]).toEqual([403, 'FORBIDDEN']);
      // Try to demote themselves.
      const demote = await call(app, 'patch', `/admin/users/${admin.id}`, admin.token).send({ role: 'user' });
      // Refused.
      expect(demote.status).toBe(403);
      // The account is unchanged in the database.
      const row = await User.findById(admin.id);
      // Still an active administrator.
      expect([row.role, row.accountStatus]).toEqual(['admin', 'ACTIVE']);
    });

    // However many administrators are suspended or demoted, one active administrator always remains.
    it('always leaves at least one active administrator', async () => {
      // Suspend the second administrator, then demote them.
      await call(app, 'patch', `/admin/users/${admin2.id}`, admin.token).send({ accountStatus: 'SUSPENDED' });
      // Demote them as well.
      await call(app, 'patch', `/admin/users/${admin2.id}`, admin.token).send({ role: 'user' });
      // The second administrator can no longer demote the first, because they are locked out.
      expect((await call(app, 'patch', `/admin/users/${admin.id}`, admin2.token).send({ role: 'user' })).status).toBe(403);
      // The first administrator is still an active administrator.
      expect(await User.countDocuments({ role: 'admin', accountStatus: 'ACTIVE' })).toBeGreaterThanOrEqual(1);
    });

    // Bad input.
    it('refuses bad input', async () => {
      // An empty body.
      expect((await call(app, 'patch', `/admin/users/${other.id}`, admin.token).send({})).status).toBe(400);
      // A field that may not be changed here.
      expect((await call(app, 'patch', `/admin/users/${other.id}`, admin.token).send({ email: 'new@example.com' })).status).toBe(400);
      // A password hash, which must never be settable.
      expect((await call(app, 'patch', `/admin/users/${other.id}`, admin.token).send({ passwordHash: 'x' })).status).toBe(400);
      // A forbidden field sent together with an allowed one is refused, not quietly dropped.
      expect((await call(app, 'patch', `/admin/users/${other.id}`, admin.token).send({ accountStatus: 'ACTIVE', passwordHash: 'x' })).status).toBe(400);
      // A role that does not exist.
      expect((await call(app, 'patch', `/admin/users/${other.id}`, admin.token).send({ role: 'owner' })).status).toBe(400);
      // A badly formed id.
      expect((await call(app, 'patch', '/admin/users/nope', admin.token).send({ accountStatus: 'ACTIVE' })).status).toBe(400);
      // An id that matches nobody.
      expect((await call(app, 'patch', `/admin/users/${new mongoose.Types.ObjectId()}`, admin.token).send({ accountStatus: 'ACTIVE' })).status).toBe(404);
    });
  });
});
