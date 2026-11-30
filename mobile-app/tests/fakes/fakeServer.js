// A PRETEND FINDIT SERVER for the tests. It answers over `fetch` in the real server's exact reply
// format ({ success, data, meta } and { success: false, error: { code, message, details } }), using
// the same rules as the real backend (who may see, edit and close what; search; login; profile).
// The app's real client, API files and screens run against it, so tests exercise the whole app
// except the network itself. Its behaviour is compared with the real backend by the tests.

import { ApiError } from './httpFail';
import { browse, mine } from './search';
import { closeRecord, createRecord, getRecord, allRecords, updateRecord } from './store';
import { previewZones } from './zones';
import { sampleOptions, sampleUserFor } from './sampleData';

const BASE_URL = 'http://fake.server/api/v1';

const ok = (data, { status = 200, meta } = {}) => ({ status, body: { success: true, data, ...(meta ? { meta } : {}) } });
const fail = (status, code, message, details) => ({ status, body: { success: false, error: { code, message, ...(details ? { details } : {}) } } });
const toView = (user) => {
  const { password, ...view } = user;
  return view;
};

function parseQuery(text) {
  const query = {};
  for (const pair of text ? text.split('&') : []) {
    const [key, value = ''] = pair.split('=');
    query[decodeURIComponent(key)] = decodeURIComponent(value);
  }
  return query;
}

export function createFakeServer() {
  const users = [{ ...sampleUserFor({ fullName: 'Amina Yusuf', email: 'amina.yusuf@example.com' }), id: 'u1', password: 'Sunrise2026' }];
  const tokens = new Map([['test-token', 'u1']]);
  const requests = [];
  const behaviour = { hang: false, offline: false, rawReply: null };

  const authedUser = (headers) => {
    const match = /^Bearer (.+)$/.exec(headers.Authorization || '');
    const user = match && tokens.has(match[1]) ? users.find((candidate) => candidate.id === tokens.get(match[1])) : null;
    if (!user) throw new ApiError('Please log in to continue.', { status: 401, code: 'UNAUTHENTICATED' });
    return user;
  };

  const session = (user) => {
    const token = `token-${user.id}-${tokens.size}`;
    tokens.set(token, user.id);
    return { user: toView(user), token, expiresIn: '7d' };
  };

  function route(method, path, query, headers, body) {
    if (method === 'GET' && path === '/health') return ok({ status: 'ok', database: 'connected', uptimeSeconds: 42, time: new Date().toISOString() });
    if (method === 'GET' && path === '/meta/options') return ok(sampleOptions);

    if (method === 'POST' && path === '/auth/login') {
      const user = users.find((candidate) => candidate.email === String(body.email || '').trim().toLowerCase());
      if (!user || user.password !== body.password) return fail(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
      return ok(session(user));
    }
    if (method === 'POST' && path === '/auth/register') {
      const email = String(body.email || '').trim().toLowerCase();
      if (Object.keys(body).some((key) => !['fullName', 'email', 'password', 'phoneNumber', 'contactPreference'].includes(key))) {
        return fail(400, 'VALIDATION_ERROR', 'Some fields are invalid.', Object.keys(body).filter((key) => !['fullName', 'email', 'password'].includes(key)).map((field) => ({ field, message: 'This field is not accepted.' })));
      }
      if (users.some((candidate) => candidate.email === email)) return fail(409, 'CONFLICT', 'An account with this email already exists.', [{ field: 'email', message: 'An account with this email already exists.' }]);
      const user = { ...sampleUserFor({ fullName: body.fullName, email }), id: `u${users.length + 1}`, password: body.password };
      users.push(user);
      return ok(session(user), { status: 201 });
    }

    const me = authedUser(headers); // everything below needs a login
    if (method === 'GET' && (path === '/auth/me' || path === '/users/me')) return ok({ user: toView(me) });
    if (method === 'PATCH' && path === '/users/me') {
      const extra = Object.keys(body).filter((key) => !['fullName', 'phoneNumber', 'contactPreference'].includes(key));
      if (extra.length > 0) return fail(400, 'VALIDATION_ERROR', 'Some fields are invalid.', extra.map((field) => ({ field, message: 'This field is not accepted.' })));
      if (Object.keys(body).length === 0) return fail(400, 'VALIDATION_ERROR', 'Some fields are invalid.', [{ field: '', message: 'Send at least one field to change.' }]);
      Object.assign(me, body);
      return ok({ user: toView(me) });
    }
    if (method === 'PATCH' && path === '/users/me/password') {
      if (body.currentPassword !== me.password) return fail(400, 'VALIDATION_ERROR', 'Some fields are invalid.', [{ field: 'currentPassword', message: 'Current password is incorrect.' }]);
      if (body.newPassword === body.currentPassword) return fail(400, 'VALIDATION_ERROR', 'Some fields are invalid.', [{ field: 'newPassword', message: 'The new password must be different from the current one.' }]);
      me.password = body.newPassword;
      return ok({ message: 'Password updated.' });
    }

    if (method === 'GET' && path === '/items') {
      const page = query.page ? Number(query.page) : 1;
      const limit = query.limit ? Number(query.limit) : 20;
      if (limit > 50 || limit < 1) return fail(400, 'VALIDATION_ERROR', 'Some fields are invalid.', [{ field: 'limit', message: 'limit can be at most 50.' }]);
      if (query.q !== undefined && query.q.trim().length < 2) return fail(400, 'VALIDATION_ERROR', 'Some fields are invalid.', [{ field: 'q', message: 'Search text must be at least 2 characters.' }]);
      if (query.status === 'CLOSED') return fail(400, 'VALIDATION_ERROR', 'Some fields are invalid.', [{ field: 'status', message: 'Status must be one of: OPEN, POTENTIAL_MATCH, UNDER_VERIFICATION, APPROVED_FOR_RETURN, RETURNED.' }]);
      const result = browse(allRecords(), previewZones, { ...query, page, limit });
      return ok(result.items, { meta: result.meta });
    }
    if (method === 'GET' && path === '/items/mine') {
      const result = mine(allRecords(), { ...query, page: query.page ? Number(query.page) : 1, limit: query.limit ? Number(query.limit) : 20 });
      return ok(result.items, { meta: result.meta });
    }
    if (method === 'POST' && path === '/items') return ok({ item: createRecord(body) }, { status: 201 });
    const one = /^\/items\/([^/]+)(\/close)?$/.exec(path);
    if (one && method === 'GET' && !one[2]) return ok({ item: getRecord(decodeURIComponent(one[1])) });
    if (one && method === 'PATCH' && !one[2]) return ok({ item: updateRecord(decodeURIComponent(one[1]), body) });
    if (one && method === 'PATCH' && one[2]) return ok({ item: closeRecord(decodeURIComponent(one[1]), body.reason) });
    return fail(404, 'NOT_FOUND', 'Not found.');
  }

  async function fetchImpl(url, init = {}) {
    const text = String(url);
    const [pathAndQuery] = text.replace(BASE_URL, '').split('#');
    const [path, queryText] = pathAndQuery.split('?');
    const headers = init.headers || {};
    const body = init.body ? JSON.parse(init.body) : {};
    requests.push({ method: init.method || 'GET', path, query: parseQuery(queryText), headers: { ...headers }, body: init.body ? body : undefined, url: text });

    if (behaviour.offline) throw new TypeError('Network request failed');
    if (behaviour.hang) {
      await new Promise((resolve, reject) => {
        if (init.signal) init.signal.addEventListener('abort', () => reject(Object.assign(new Error('Aborted'), { name: 'AbortError' })));
      });
    }
    if (behaviour.rawReply) return behaviour.rawReply;

    let reply;
    try {
      reply = route(init.method || 'GET', path, parseQuery(queryText), headers, body);
    } catch (error) {
      if (error.status) reply = fail(error.status, error.code, error.message, error.details && error.details.length ? error.details : undefined);
      else throw error;
    }
    const payload = JSON.stringify(reply.body);
    return { ok: reply.status >= 200 && reply.status < 300, status: reply.status, headers: { get: () => null }, text: async () => payload };
  }

  return {
    baseUrl: BASE_URL,
    fetch: fetchImpl,
    requests,
    users,
    tokens,
    behaviour,
    /** Make every saved login invalid (as if it had expired). */
    expireAllTokens: () => tokens.clear(),
  };
}
