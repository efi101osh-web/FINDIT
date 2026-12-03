// A pretend backend for the tests: it answers the same web addresses as the real one, with the
// same reply shapes, using a few people and reports kept in memory. The real backend is checked
// separately (backend/tests/admin.test.js), and the whole thing together in a real browser.
import { vi } from 'vitest';

// The password every pretend account uses.
export const PASSWORD = 'Sunrise2026';

// Builds one pretend account.
const makeUser = (id, fullName, role = 'user', accountStatus = 'ACTIVE') => ({
  id,
  fullName,
  email: `${fullName.split(' ')[0].toLowerCase()}@example.com`,
  role,
  accountStatus,
  phoneNumber: null,
  contactPreference: 'IN_APP',
  createdAt: '2026-11-20T09:00:00.000Z',
});

// Builds one pretend report, with the fields the real list and detail replies carry.
const makeItem = (id, title, extra = {}) => ({
  id,
  reportType: 'LOST',
  title,
  category: 'ELECTRONICS',
  colour: 'BLACK',
  generalLocation: 'LIBRARY',
  locationDetail: null,
  dateOccurred: '2026-11-30T00:00:00.000Z',
  status: 'OPEN',
  image: null,
  isMine: false,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  description: 'A short description.',
  brand: null,
  approximateTime: 'AFTERNOON',
  images: [],
  privateDetails: 'Blue sticker inside the case.',
  closedAt: null,
  closeReason: null,
  reporterId: 'u2',
  handedToOffice: null,
  ...extra,
});

// Starts a fresh set of pretend data and returns the fake backend.
export function createFakeBackend() {
  // The accounts: an administrator, two ordinary users and a suspended one.
  const users = [makeUser('u1', 'Ada Admin', 'admin'), makeUser('u2', 'Amina Yusuf'), makeUser('u3', 'Chidi Obi'), makeUser('u4', 'Sola Banned', 'user', 'SUSPENDED')];
  // The reports.
  const items = [
    makeItem('i1', 'Black headphones', { createdAt: '2026-12-03T10:00:00.000Z' }),
    makeItem('i2', 'Calculator in blue case', { reportType: 'FOUND', handedToOffice: true, createdAt: '2026-12-02T10:00:00.000Z' }),
    makeItem('i3', 'Grey umbrella', { status: 'CLOSED', closedAt: '2026-12-02T12:00:00.000Z', closeReason: 'Duplicate report.', createdAt: '2026-12-01T10:00:00.000Z' }),
  ];
  // Every request the screens made, so tests can check what was sent: { method, path, query, body }.
  const calls = [];
  // Extra delay (milliseconds) to add to a path, so a test can make one answer slower than another.
  const delays = {};

  // The reply for a success.
  const ok = (data, meta) => ({ status: 200, body: { success: true, data, ...(meta ? { meta } : {}) } });
  // The reply for a refusal.
  const fail = (status, code, message, details) => ({ status, body: { success: false, error: { code, message, details } } });
  // The paging details.
  const paging = (page, limit, total) => ({ page, limit, total, totalPages: Math.ceil(total / limit) });
  // The one-row version of a report that the admin list sends.
  const toRow = (item) => {
    // Find the writer.
    const writer = users.find((user) => user.id === item.reporterId);
    // Leave out the private fields, as the real list does.
    const { privateDetails, closeReason, closedAt, reporterId, description, brand, approximateTime, images, ...card } = item;
    // Add the writer's name only.
    return { ...card, reporter: writer ? { id: writer.id, fullName: writer.fullName } : null };
  };

  // Works out the reply for one request.
  function handle({ method, path, query, body, token }) {
    // Who is asking: the token is "token-" followed by the account id.
    const caller = token && token.startsWith('token-') ? users.find((user) => user.id === token.slice(6)) : null;

    // Public: the lists of values.
    if (method === 'GET' && path === '/meta/options') return ok({ campusLocations: [{ code: 'LIBRARY', label: 'Library' }] });
    // Public: sign in.
    if (method === 'POST' && path === '/auth/login') {
      // Find the account.
      const person = users.find((user) => user.email === body.email);
      // Wrong email or password.
      if (!person || body.password !== PASSWORD) return fail(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
      // A suspended account cannot sign in.
      if (person.accountStatus === 'SUSPENDED') return fail(403, 'ACCOUNT_SUSPENDED', 'This account has been suspended.');
      // Signed in.
      return ok({ user: person, token: `token-${person.id}`, expiresIn: '7d' });
    }
    // Everything else needs a valid login.
    if (!caller) return fail(401, 'UNAUTHENTICATED', 'Please log in to continue.');
    // Who am I.
    if (method === 'GET' && path === '/auth/me') return ok({ user: caller });
    // One report in full: an administrator also gets the writer's contact details.
    if (method === 'GET' && path.startsWith('/items/')) {
      // Find it.
      const item = items.find((candidate) => candidate.id === path.slice(7));
      // No such report.
      if (!item) return fail(404, 'NOT_FOUND', 'Report not found.');
      // The writer.
      const writer = users.find((user) => user.id === item.reporterId);
      // The full view.
      return ok({ item: { ...item, reporter: { id: writer.id, fullName: writer.fullName, email: writer.email, phoneNumber: null, contactPreference: 'IN_APP' } } });
    }

    // Only administrators may use /admin.
    if (path.startsWith('/admin') && caller.role !== 'admin') return fail(403, 'FORBIDDEN', 'You are not allowed to do that.');

    // The headline numbers.
    if (method === 'GET' && path === '/admin/overview') {
      // Count the reports by status, with a zero for every status.
      const byStatus = { OPEN: 0, POTENTIAL_MATCH: 0, UNDER_VERIFICATION: 0, APPROVED_FOR_RETURN: 0, RETURNED: 0, CLOSED: 0 };
      // Fill in the real counts.
      for (const item of items) byStatus[item.status] += 1;
      // The numbers.
      const active = (type) => items.filter((item) => item.reportType === type && item.status !== 'CLOSED' && item.status !== 'RETURNED').length;
      // The reply.
      return ok({
        users: { total: users.length, active: users.filter((user) => user.accountStatus === 'ACTIVE').length, suspended: users.filter((user) => user.accountStatus === 'SUSPENDED').length },
        items: {
          lost: { total: items.filter((item) => item.reportType === 'LOST').length, active: active('LOST') },
          found: { total: items.filter((item) => item.reportType === 'FOUND').length, active: active('FOUND') },
          byStatus,
        },
        recentItems: [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5).map(toRow),
      });
    }
    // Every report, with filters and paging.
    if (method === 'GET' && path === '/admin/items') {
      // Apply the filters that were sent.
      let found = items.filter((item) => (!query.reportType || item.reportType === query.reportType) && (!query.status || item.status === query.status) && (!query.q || item.title.toLowerCase().includes(query.q.toLowerCase())));
      // Newest first.
      found = [...found].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      // The page.
      const page = Number(query.page || 1);
      const limit = Number(query.limit || 20);
      // The reply.
      return ok(found.slice((page - 1) * limit, page * limit).map(toRow), paging(page, limit, found.length));
    }
    // Close or reopen a report.
    if (method === 'PATCH' && /^\/admin\/items\/[^/]+\/status$/.test(path)) {
      // Find it.
      const item = items.find((candidate) => candidate.id === path.split('/')[3]);
      // No such report.
      if (!item) return fail(404, 'NOT_FOUND', 'Report not found.');
      // Closing needs a note.
      if (body.status === 'CLOSED' && !body.note) return fail(400, 'VALIDATION_ERROR', 'Some fields are invalid.', [{ field: 'note', message: 'A note is required when closing a report.' }]);
      // Closing a report that is already closed, or opening one that is not closed.
      if ((body.status === 'CLOSED' && item.status === 'CLOSED') || (body.status === 'OPEN' && item.status !== 'CLOSED')) return fail(409, 'INVALID_STATE_TRANSITION', `A report that is ${item.status} cannot be changed to ${body.status} this way.`);
      // Make the change.
      item.status = body.status;
      item.closeReason = body.status === 'CLOSED' ? body.note : null;
      item.closedAt = body.status === 'CLOSED' ? '2026-12-03T12:00:00.000Z' : null;
      // The reply.
      return ok({ item });
    }
    // Every account, with filters and paging.
    if (method === 'GET' && path === '/admin/users') {
      // Apply the filters that were sent.
      const found = users.filter((user) => (!query.role || user.role === query.role) && (!query.accountStatus || user.accountStatus === query.accountStatus) && (!query.q || `${user.fullName} ${user.email}`.toLowerCase().includes(query.q.toLowerCase())));
      // The page.
      const page = Number(query.page || 1);
      const limit = Number(query.limit || 20);
      // The reply.
      return ok(found.slice((page - 1) * limit, page * limit), paging(page, limit, found.length));
    }
    // Suspend, reactivate or change the role of an account.
    if (method === 'PATCH' && path.startsWith('/admin/users/')) {
      // Find it.
      const person = users.find((user) => user.id === path.slice(13));
      // No such account.
      if (!person) return fail(404, 'NOT_FOUND', 'User not found.');
      // An administrator may not change their own account.
      if (person.id === caller.id) return fail(403, 'FORBIDDEN', 'You cannot change your own role or account status.');
      // Apply the change.
      Object.assign(person, body);
      // The reply.
      return ok({ user: person });
    }
    // Anything else does not exist.
    return fail(404, 'NOT_FOUND', 'Not found.');
  }

  // The stand-in for the browser's fetch.
  const fetchStub = vi.fn(async (url, options = {}) => {
    // Break the address into the path and the options.
    const parsed = new URL(url);
    // Drop the "/api/v1" start.
    const path = parsed.pathname.replace(/^\/api\/v1/, '');
    // The options as a plain object.
    const query = Object.fromEntries(parsed.searchParams.entries());
    // The body, if any.
    const body = options.body ? JSON.parse(options.body) : undefined;
    // The login token, if any.
    const header = (options.headers && options.headers.Authorization) || '';
    // Note the request.
    calls.push({ method: options.method || 'GET', path, query, body });
    // Wait, if this path was given a delay.
    if (delays[path]) await new Promise((resolve) => setTimeout(resolve, delays[path]));
    // Work out the reply.
    const result = handle({ method: options.method || 'GET', path, query, body, token: header.replace('Bearer ', '') });
    // Hand back something that looks like a web reply.
    return { ok: result.status < 400, status: result.status, json: async () => result.body };
  });

  // Everything a test needs.
  return { users, items, calls, delays, fetchStub };
}
