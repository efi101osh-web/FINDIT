// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// The administrator rules that need no database: the request validators and the report filter.
// (The behaviour against a real database is in admin.test.js.)

// Load the administrator validators.
const { adminListItemsQuery, adminItemStatusSchema, adminListUsersQuery, adminUpdateUserSchema } = require('../src/validators/adminValidators');
// Load the filter builder.
const { buildAdminFilter } = require('../src/services/itemSearch');

// A helper that returns the names of the refused fields.
const refused = (schema, input) => {
  // Check the input against the rules.
  const result = schema.safeParse(input);
  // It must have been refused.
  expect(result.success).toBe(false);
  // Hand back which fields were the problem.
  return result.error.issues.map((issue) => issue.path[0] ?? '(unknown field)');
};

// Tests for the report list options.
describe('adminListItemsQuery', () => {
  // Defaults are filled in.
  test('needs nothing, and fills in the paging defaults', () => {
    // Parse an empty request.
    const result = adminListItemsQuery.safeParse({});
    // It is accepted.
    expect(result.success).toBe(true);
    // The first page of twenty.
    expect(result.data).toEqual({ page: 1, limit: 20 });
  });

  // Unlike the public list, CLOSED is allowed.
  test('allows any status, including CLOSED', () => {
    // Every status is accepted.
    for (const status of ['OPEN', 'POTENTIAL_MATCH', 'UNDER_VERIFICATION', 'APPROVED_FOR_RETURN', 'RETURNED', 'CLOSED']) {
      // Check one status.
      expect([status, adminListItemsQuery.safeParse({ status }).success]).toEqual([status, true]);
    }
  });

  // Bad values and unknown options are refused.
  test('refuses unknown options and bad values', () => {
    // An unknown option.
    expect(refused(adminListItemsQuery, { role: 'admin' })).toEqual(['(unknown field)']);
    // A status that does not exist.
    expect(refused(adminListItemsQuery, { status: 'GONE' })).toEqual(['status']);
    // A page of zero.
    expect(refused(adminListItemsQuery, { page: 0 })).toEqual(['page']);
    // Too many per page.
    expect(refused(adminListItemsQuery, { limit: 500 })).toEqual(['limit']);
    // Search text that is too short.
    expect(refused(adminListItemsQuery, { q: 'a' })).toEqual(['q']);
  });
});

// Tests for the filter that the list builds.
describe('buildAdminFilter', () => {
  // With nothing chosen, nothing is hidden.
  test('has no status condition by default, so closed reports are included', () => {
    // An empty request gives an empty filter.
    expect(buildAdminFilter({})).toEqual({});
    // Even a missing request works.
    expect(buildAdminFilter()).toEqual({});
  });

  // A chosen status is used as it is.
  test('uses the chosen status and type', () => {
    // Closed found reports.
    expect(buildAdminFilter({ status: 'CLOSED', reportType: 'FOUND' })).toEqual({ status: 'CLOSED', reportType: 'FOUND' });
  });

  // Search text is escaped and only searches the public fields.
  test('escapes the search text and searches only public fields', () => {
    // Build a filter for a risky search.
    const filter = buildAdminFilter({ q: 'a.*b' });
    // One condition for the one word.
    expect(filter.$and).toHaveLength(1);
    // Which fields can match.
    const fields = filter.$and[0].$or.flatMap((condition) => Object.keys(condition));
    // Only public fields; never the private ones.
    expect(fields).toEqual(expect.arrayContaining(['title', 'description']));
    // No private field is searched.
    expect(fields).not.toContain('privateDetails');
    // No storage location is searched.
    expect(fields).not.toContain('privateStorageLocation');
    // The pattern characters are made harmless.
    expect(filter.$and[0].$or[0].title.$regex).toBe('a\\.\\*b');
  });
});

// Tests for closing and reopening a report.
describe('adminItemStatusSchema', () => {
  // Closing needs a note.
  test('closing needs a note', () => {
    // No note.
    expect(refused(adminItemStatusSchema, { status: 'CLOSED' })).toEqual(['note']);
    // A note made only of spaces counts as none.
    expect(refused(adminItemStatusSchema, { status: 'CLOSED', note: '   ' })).toEqual(['note']);
    // A real note is accepted.
    expect(adminItemStatusSchema.safeParse({ status: 'CLOSED', note: 'Duplicate.' }).success).toBe(true);
  });

  // Reopening does not need one.
  test('reopening does not need a note', () => {
    // Accepted without a note.
    expect(adminItemStatusSchema.safeParse({ status: 'OPEN' }).success).toBe(true);
  });

  // Only OPEN and CLOSED can be chosen, and nothing else can be sent.
  test('only OPEN or CLOSED, and no other fields', () => {
    // A status that is set by the system, not by hand.
    expect(refused(adminItemStatusSchema, { status: 'RETURNED' })).toEqual(['status']);
    // An extra field.
    expect(refused(adminItemStatusSchema, { status: 'OPEN', title: 'Hacked' })).toEqual(['(unknown field)']);
    // A note that is too long.
    expect(refused(adminItemStatusSchema, { status: 'CLOSED', note: 'x'.repeat(201) })).toEqual(['note']);
  });
});

// Tests for the account list options.
describe('adminListUsersQuery', () => {
  // Valid choices.
  test('accepts a role, a status and search text', () => {
    // A full request.
    expect(adminListUsersQuery.safeParse({ q: 'amina', role: 'user', accountStatus: 'SUSPENDED', page: '2', limit: '10' }).success).toBe(true);
  });

  // Bad choices.
  test('refuses unknown values and options', () => {
    // A role that does not exist.
    expect(refused(adminListUsersQuery, { role: 'boss' })).toEqual(['role']);
    // A status that does not exist.
    expect(refused(adminListUsersQuery, { accountStatus: 'BANNED' })).toEqual(['accountStatus']);
    // An option that is not allowed.
    expect(refused(adminListUsersQuery, { sort: 'name' })).toEqual(['(unknown field)']);
  });
});

// Tests for changing an account.
describe('adminUpdateUserSchema', () => {
  // The two things an administrator may change.
  test('accepts a status, a role, or both', () => {
    // A status alone.
    expect(adminUpdateUserSchema.safeParse({ accountStatus: 'SUSPENDED' }).success).toBe(true);
    // A role alone.
    expect(adminUpdateUserSchema.safeParse({ role: 'recovery_officer' }).success).toBe(true);
    // Both together.
    expect(adminUpdateUserSchema.safeParse({ role: 'user', accountStatus: 'ACTIVE' }).success).toBe(true);
  });

  // Nothing else may be changed.
  test('refuses an empty request and any other field', () => {
    // Nothing sent.
    expect(adminUpdateUserSchema.safeParse({}).success).toBe(false);
    // The email may not be changed here.
    expect(refused(adminUpdateUserSchema, { email: 'a@b.com' })).toEqual(['(unknown field)']);
    // The password hash may never be set.
    expect(refused(adminUpdateUserSchema, { passwordHash: 'x' })).toEqual(['(unknown field)']);
    // A forbidden field is refused even when it comes with an allowed one (it is never quietly dropped).
    expect(refused(adminUpdateUserSchema, { role: 'user', passwordHash: 'x' })).toEqual(['(unknown field)']);
    // A role that does not exist.
    expect(refused(adminUpdateUserSchema, { role: 'owner' })).toEqual(['role']);
  });
});
