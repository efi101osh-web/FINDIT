// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// The demo accounts and example reports: that they are valid, that adding them is safe to repeat, and
// that removing them touches nothing else. (The database tests run with `npm run test:db`.)

// Load the database library.
const mongoose = require('mongoose');
// Load the models.
const User = require('../src/models/User');
const Item = require('../src/models/Item');
// Load the demo data functions.
const { DEMO_ACCOUNTS, DEMO_REPORTS, seedDemoData, removeDemoData, makeDemoPassword, dayAgo } = require('../src/services/demoDataService');
// Load the real rules for a new report, and the password rules.
const { createItemSchema } = require('../src/validators/itemValidators');
const { newPassword } = require('../src/validators/fields');
// Load the password helper.
const createPasswordService = require('../src/services/passwordService');
// Load the test helpers.
const { makeTestApp } = require('./helpers/testConfig');
const { describeWithDatabase, connectTestDatabase, cleanUpTestDatabase } = require('./helpers/database');
const { registerViaApi, loginViaApi } = require('./helpers/users');
const { createItem, validLost, call } = require('./helpers/items');

// The fastest password setting, so tests are quick.
const passwords = createPasswordService({ rounds: 4 });

// Tests that need no database.
describe('the demo data itself', () => {
  // The most important check: every example report is a report the app would accept.
  test('every example report passes the same rules as a report typed into the app', () => {
    // Go through every example report.
    for (const report of DEMO_REPORTS) {
      // Take out the bookkeeping fields and write the day as text, as the app sends it.
      const { owner, daysAgo, ...fields } = report;
      // Check it against the real rules.
      const result = createItemSchema.safeParse({ ...fields, dateOccurred: dayAgo(daysAgo).toISOString().slice(0, 10) });
      // It must pass; if not, show which one and why.
      expect([report.title, result.success ? 'ok' : result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)]).toEqual([report.title, 'ok']);
    }
  });

  // No two reports of one writer share a title (that is how "already added" is recognised).
  test('no writer has two reports with the same title', () => {
    // Make a key from the writer and the title.
    const keys = DEMO_REPORTS.map((report) => `${report.owner}|${report.title}`);
    // They must all be different.
    expect(new Set(keys).size).toBe(keys.length);
  });

  // Every report belongs to one of the demo accounts, and both lost and found are shown.
  test('has ten reports from the two accounts, lost and found', () => {
    // Ten reports.
    expect(DEMO_REPORTS).toHaveLength(10);
    // Every writer is a real position in the account list.
    expect(DEMO_REPORTS.every((report) => DEMO_ACCOUNTS[report.owner])).toBe(true);
    // Both kinds appear.
    expect(new Set(DEMO_REPORTS.map((report) => report.reportType))).toEqual(new Set(['LOST', 'FOUND']));
  });

  // The addresses can never belong to a real person.
  test('uses email addresses that cannot be real', () => {
    // They all end in the reserved ".test".
    expect(DEMO_ACCOUNTS.every((account) => account.email.endsWith('.test'))).toBe(true);
  });

  // The throwaway password passes the app's rules and differs each time.
  test('makes a password that passes the rules and is different each time', () => {
    // Make several.
    const made = Array.from({ length: 20 }, makeDemoPassword);
    // Each one passes the rules for a new password.
    for (const password of made) expect([password, newPassword.safeParse(password).success]).toEqual([password, true]);
    // They are not all the same.
    expect(new Set(made).size).toBeGreaterThan(15);
  });
});

// Tests that use a real database.
describeWithDatabase('adding and removing the demo data', () => {
  // The test app.
  const app = makeTestApp();

  // Connect to a throwaway database.
  beforeAll(connectTestDatabase);
  // Delete it at the end.
  afterAll(cleanUpTestDatabase);

  // Start each test with nothing in the database.
  beforeEach(async () => {
    // Remove every account and report.
    await Promise.all([User.deleteMany({}), Item.deleteMany({})]);
  });

  // The first run.
  it('creates two accounts and ten reports, and the password logs in', async () => {
    // Add the demo data.
    const result = await seedDemoData({ passwords });
    // Two accounts and ten reports were made, and a password was given.
    expect([result.createdUsers, result.createdItems, typeof result.password]).toEqual([2, 10, 'string']);
    // The database agrees.
    expect([await User.countDocuments(), await Item.countDocuments()]).toEqual([2, 10]);
    // The printed password really logs in through the API.
    const login = await loginViaApi(app, DEMO_ACCOUNTS[0].email, result.password);
    // Logged in as an ordinary user, never an administrator.
    expect([login.status, login.body.data.user.role]).toEqual([200, 'user']);
  });

  // Running it again.
  it('does nothing the second time, and does not give out a password', async () => {
    // First run.
    await seedDemoData({ passwords });
    // Second run.
    const again = await seedDemoData({ passwords });
    // Nothing new, and no password to show.
    expect(again).toEqual({ createdUsers: 0, createdItems: 0, password: null });
    // Still exactly the same amount in the database.
    expect([await User.countDocuments(), await Item.countDocuments()]).toEqual([2, 10]);
  });

  // A report that was deleted comes back on the next run, others are not duplicated.
  it('adds back only what is missing', async () => {
    // First run.
    await seedDemoData({ passwords });
    // Delete one report.
    await Item.deleteOne({ title: 'Grey hoodie' });
    // Run again.
    const again = await seedDemoData({ passwords });
    // Only the missing one was added.
    expect([again.createdUsers, again.createdItems]).toEqual([0, 1]);
    // Ten again, with one hoodie.
    expect([await Item.countDocuments(), await Item.countDocuments({ title: 'Grey hoodie' })]).toEqual([10, 1]);
  });

  // Another person can find the examples, but never sees private details.
  it('shows the examples to other users through the real browse and search, without private details', async () => {
    // Add the demo data.
    await seedDemoData({ passwords });
    // A real, separate person signs up.
    const person = await registerViaApi(app);
    // They search for the keys.
    const res = await call(app, 'get', '/items?q=keys', person.token);
    // They find the found keys.
    expect(res.body.data.map((card) => card.title)).toEqual(['Set of keys with a blue tag']);
    // The newest reports come first in the plain list.
    const list = await call(app, 'get', '/items?limit=50', person.token);
    // All ten are there.
    expect(list.body.data).toHaveLength(10);
    // A day-old report is listed before a five-day-old one.
    const titles = list.body.data.map((card) => card.title);
    expect(titles.indexOf('Black wireless headphones')).toBeLessThan(titles.indexOf('Silver laptop charger'));
    // The private details and storage places are nowhere in the reply.
    const text = JSON.stringify(list.body);
    expect(text).not.toContain('Scratch on the left earcup');
    expect(text).not.toContain('Security Office, shelf B');
  });

  // Removing.
  it('removes the demo accounts and reports and nothing else', async () => {
    // A real person with a real report; their email even contains the word "demo".
    const person = await registerViaApi(app, { email: 'demonstrator.real@example.com' });
    // They write a report.
    await createItem(app, person.token, validLost({ title: 'My real umbrella' }));
    // Add the demo data.
    await seedDemoData({ passwords });
    // Remove it.
    const removed = await removeDemoData();
    // Two accounts and ten reports went.
    expect(removed).toEqual({ removedUsers: 2, removedItems: 10 });
    // The real person and their report are still there.
    expect(await User.countDocuments()).toBe(1);
    expect((await Item.find()).map((item) => item.title)).toEqual(['My real umbrella']);
    // The demo accounts cannot log in any more.
    expect((await loginViaApi(app, DEMO_ACCOUNTS[0].email)).status).toBe(401);
  });

  // Removing twice, and adding again afterwards.
  it('can be removed twice and added again', async () => {
    // Add, then remove, then remove again.
    await seedDemoData({ passwords });
    await removeDemoData();
    expect(await removeDemoData()).toEqual({ removedUsers: 0, removedItems: 0 });
    // Add again: a fresh start.
    const again = await seedDemoData({ passwords });
    expect([again.createdUsers, again.createdItems]).toEqual([2, 10]);
  });

  // A real account that happens to share nothing with the demo ones is never touched by a re-run.
  it('never changes an existing account or report that is not part of the demo', async () => {
    // A real person and report.
    const person = await registerViaApi(app);
    await createItem(app, person.token, validLost({ title: 'Black wireless headphones' }));
    // Add the demo data (which has a report with the same title, but a different writer).
    const result = await seedDemoData({ passwords });
    // All ten demo reports were still added.
    expect(result.createdItems).toBe(10);
    // Removing the demo data keeps the real report that shares a title.
    await removeDemoData();
    expect(await Item.countDocuments({ title: 'Black wireless headphones' })).toBe(1);
    // And the real person can still log in.
    expect((await loginViaApi(app, person.body.email)).status).toBe(200);
    // The real account was not counted as demo.
    expect(await User.countDocuments({ email: person.body.email })).toBe(1);
  });
});
