// A PRETEND FINDIT SERVER for the tests. It answers over `fetch` in the real server's exact reply
// format ({ success, data, meta } and { success: false, error: { code, message, details } }), using
// the same rules as the real backend (who may see, edit and close what; search; login; profile).
// The app's real client, API files and screens run against it, so tests exercise the whole app
// except the network itself. Its behaviour is compared with the real backend by the tests.

// Load the error type.
import { ApiError } from './httpFail';
// Load the search functions.
import { browse, mine } from './search';
// Load the store functions.
import { closeRecord, createRecord, getRecord, allRecords, updateRecord } from './store';
// Load the pretend claims.
import { createClaims } from './claims';
// Load the zones.
import { previewZones } from './zones';
// Load the example data.
import { sampleOptions, sampleUserFor } from './sampleData';

// The address the pretend server pretends to have.
const BASE_URL = 'http://fake.server/api/v1';

// Build a success reply.
const ok = (data, { status = 200, meta } = {}) => ({ status, body: { success: true, data, ...(meta ? { meta } : {}) } });
// Build a failure reply.
const fail = (status, code, message, details) => ({ status, body: { success: false, error: { code, message, ...(details ? { details } : {}) } } });
// Hide the password when showing a user.
const toView = (user) => {
  // Take the password out.
  const { password, ...view } = user;
  // Return the rest.
  return view;
};

// Read a query string into an object.
function parseQuery(text) {
  // Start empty.
  const query = {};
  // Look at each key=value pair.
  for (const pair of text ? text.split('&') : []) {
    // Split the pair.
    const [key, value = ''] = pair.split('=');
    // Decode it and save it.
    query[decodeURIComponent(key)] = decodeURIComponent(value);
  }
  // Return the query.
  return query;
}

// Remember every value added to every form exactly as it was given (the test environment's own FormData
// turns a phone file object into text, which would hide what Expo's real network call would refuse).
// The notebook lives on the form's prototype, because test files running one after another in the same
// process can share that prototype; each of them must find the same notebook.
if (typeof FormData !== 'undefined' && !FormData.prototype.__findItRawParts) {
  // The form's own append.
  const originalAppend = FormData.prototype.append;
  // The notebook: for each form, the list of [name, value] pairs added to it.
  const notebook = new WeakMap();
  // Keep the notebook on the prototype, out of sight.
  Object.defineProperty(FormData.prototype, '__findItRawParts', { value: notebook });
  // A version of append that also writes the value down.
  FormData.prototype.append = function recordingAppend(name, value, ...rest) {
    // The values added so far to this form.
    const list = notebook.get(this) || [];
    // Add this one.
    list.push([name, value]);
    // Keep the list with the form.
    notebook.set(this, list);
    // Do what append always did.
    return originalAppend.call(this, name, value, ...rest);
  };
}
// The notebook, whichever test file put it in.
const rawFormParts = typeof FormData !== 'undefined' ? FormData.prototype.__findItRawParts : new WeakMap();

// Start a new pretend server.
export function createFakeServer() {
  // One pretend user, Amina.
  const users = [{ ...sampleUserFor({ fullName: 'Amina Yusuf', email: 'amina.yusuf@example.com' }), id: 'u1', password: 'Sunrise2026' }];
  // A valid login token for her.
  const tokens = new Map([['test-token', 'u1']]);
  // The pretend claims (each pretend server starts with none).
  const claimStore = createClaims();
  // A record of every request received.
  const requests = [];
  // How many photos have been pretend-stored.
  let uploads = 0;
  // Switches that tests can use to make the server misbehave.
  const behaviour = { hang: false, offline: false, rawReply: null };

  // Find the logged-in user from the Authorization header, or refuse.
  const authedUser = (headers) => {
    // Read the Bearer token.
    const match = /^Bearer (.+)$/.exec(headers.Authorization || '');
    // Find the user it belongs to.
    const user = match && tokens.has(match[1]) ? users.find((candidate) => candidate.id === tokens.get(match[1])) : null;
    // No valid token: refuse.
    if (!user) throw new ApiError('Please log in to continue.', { status: 401, code: 'UNAUTHENTICATED' });
    // Return the user.
    return user;
  };

  // Make a new login token for a user.
  const session = (user) => {
    // A new token.
    const token = `token-${user.id}-${tokens.size}`;
    // Remember it.
    tokens.set(token, user.id);
    // Return the user and the token.
    return { user: toView(user), token, expiresIn: '7d' };
  };

  // Decide the reply for one request.
  function route(method, path, query, headers, body) {
    // The health check.
    if (method === 'GET' && path === '/health') return ok({ status: 'ok', database: 'connected', uptimeSeconds: 42, time: new Date().toISOString() });
    // The allowed values.
    if (method === 'GET' && path === '/meta/options') return ok(sampleOptions);

    // Log in.
    if (method === 'POST' && path === '/auth/login') {
      // Find the user by email.
      const user = users.find((candidate) => candidate.email === String(body.email || '').trim().toLowerCase());
      // Wrong email or password: refuse.
      if (!user || user.password !== body.password) return fail(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
      // Log in.
      return ok(session(user));
    }
    // Sign up.
    if (method === 'POST' && path === '/auth/register') {
      // Tidy the email.
      const email = String(body.email || '').trim().toLowerCase();
      // Refuse fields the sign-up form must not send.
      if (Object.keys(body).some((key) => !['fullName', 'email', 'password', 'phoneNumber', 'contactPreference'].includes(key))) {
        // Refuse the request.
        return fail(400, 'VALIDATION_ERROR', 'Some fields are invalid.', Object.keys(body).filter((key) => !['fullName', 'email', 'password'].includes(key)).map((field) => ({ field, message: 'This field is not accepted.' })));
      }
      // Refuse an email that is already used.
      if (users.some((candidate) => candidate.email === email)) return fail(409, 'CONFLICT', 'An account with this email already exists.', [{ field: 'email', message: 'An account with this email already exists.' }]);
      // Create the new user.
      const user = { ...sampleUserFor({ fullName: body.fullName, email }), id: `u${users.length + 1}`, password: body.password };
      // Save the user.
      users.push(user);
      // Reply with the new login.
      return ok(session(user), { status: 201 });
    }

    // Find who is logged in. Everything below needs a login.
    const me = authedUser(headers); // everything below needs a login
    // Who am I?
    if (method === 'GET' && (path === '/auth/me' || path === '/users/me')) return ok({ user: toView(me) });
    // Update the profile.
    if (method === 'PATCH' && path === '/users/me') {
      // Find any fields that are not allowed.
      const extra = Object.keys(body).filter((key) => !['fullName', 'phoneNumber', 'contactPreference'].includes(key));
      // Refuse them.
      if (extra.length > 0) return fail(400, 'VALIDATION_ERROR', 'Some fields are invalid.', extra.map((field) => ({ field, message: 'This field is not accepted.' })));
      // Refuse an empty update.
      if (Object.keys(body).length === 0) return fail(400, 'VALIDATION_ERROR', 'Some fields are invalid.', [{ field: '', message: 'Send at least one field to change.' }]);
      // Apply the changes.
      Object.assign(me, body);
      // Reply with the updated user.
      return ok({ user: toView(me) });
    }
    // Change the password.
    if (method === 'PATCH' && path === '/users/me/password') {
      // Refuse a wrong current password.
      if (body.currentPassword !== me.password) return fail(400, 'VALIDATION_ERROR', 'Some fields are invalid.', [{ field: 'currentPassword', message: 'Current password is incorrect.' }]);
      // Refuse an unchanged password.
      if (body.newPassword === body.currentPassword) return fail(400, 'VALIDATION_ERROR', 'Some fields are invalid.', [{ field: 'newPassword', message: 'The new password must be different from the current one.' }]);
      // Save the new password.
      me.password = body.newPassword;
      // Reply that it worked.
      return ok({ message: 'Password updated.' });
    }

    // List reports.
    if (method === 'GET' && path === '/items') {
      // Read the page number.
      const page = query.page ? Number(query.page) : 1;
      // Read the page size.
      const limit = query.limit ? Number(query.limit) : 20;
      // Refuse an out-of-range page size.
      if (limit > 50 || limit < 1) return fail(400, 'VALIDATION_ERROR', 'Some fields are invalid.', [{ field: 'limit', message: 'limit can be at most 50.' }]);
      // Refuse search text that is too short.
      if (query.q !== undefined && query.q.trim().length < 2) return fail(400, 'VALIDATION_ERROR', 'Some fields are invalid.', [{ field: 'q', message: 'Search text must be at least 2 characters.' }]);
      // Refuse the CLOSED status.
      if (query.status === 'CLOSED') return fail(400, 'VALIDATION_ERROR', 'Some fields are invalid.', [{ field: 'status', message: 'Status must be one of: OPEN, POTENTIAL_MATCH, UNDER_VERIFICATION, APPROVED_FOR_RETURN, RETURNED.' }]);
      // Search and page the reports.
      const result = browse(allRecords(), previewZones, { ...query, page, limit });
      // Reply with the cards and the paging details.
      return ok(result.items, { meta: result.meta });
    }
    // List my reports.
    if (method === 'GET' && path === '/items/mine') {
      // Search and page my reports.
      const result = mine(allRecords(), { ...query, page: query.page ? Number(query.page) : 1, limit: query.limit ? Number(query.limit) : 20 });
      // Reply with the cards and the paging details.
      return ok(result.items, { meta: result.meta });
    }
    // Upload a photo: pretend to store it and give back an address.
    if (method === 'POST' && path === '/uploads/images') {
      // The photo must be in the form.
      if (!body.get || !body.get('image')) return fail(400, 'VALIDATION_ERROR', 'Some fields are invalid.', [{ field: 'image', message: 'Choose a photo to upload.' }]);
      // Count another stored photo.
      uploads += 1;
      // Reply the way the real server does.
      return ok({ url: `https://res.cloudinary.com/demo/image/upload/v1/findit/items/fake${uploads}.jpg`, publicId: `findit/items/fake${uploads}`, width: 800, height: 600 }, { status: 201 });
    }
    // Create a report.
    if (method === 'POST' && path === '/items') return ok({ item: createRecord(body) }, { status: 201 });
    // Match item paths such as /items/ID and /items/ID/close.
    const one = /^\/items\/([^/]+)(\/close)?$/.exec(path);
    // Open a report.
    if (one && method === 'GET' && !one[2]) return ok({ item: getRecord(decodeURIComponent(one[1])) });
    // Edit a report.
    if (one && method === 'PATCH' && !one[2]) return ok({ item: updateRecord(decodeURIComponent(one[1]), body) });
    // Close a report.
    if (one && method === 'PATCH' && one[2]) return ok({ item: closeRecord(decodeURIComponent(one[1]), body.reason) });
    // Send a claim.
    if (method === 'POST' && path === '/claims') return ok({ claim: claimStore.create(me, body) }, { status: 201 });
    // List my claims.
    if (method === 'GET' && path === '/claims/mine') {
      // Ask the pretend claims for the list.
      const result = claimStore.listMine(me);
      // Reply with the claims and the paging details.
      return ok(result.data, { meta: result.meta });
    }
    // Match claim paths such as /claims/ID and /claims/ID/withdraw.
    const claim = /^\/claims\/([^/]+)(\/withdraw)?$/.exec(path);
    // Open one of my claims.
    if (claim && method === 'GET' && !claim[2]) return ok({ claim: claimStore.getMine(me, decodeURIComponent(claim[1])) });
    // Withdraw one of my claims.
    if (claim && method === 'PATCH' && claim[2]) return ok({ claim: claimStore.withdraw(me, decodeURIComponent(claim[1])) });
    // Anything else is not found.
    return fail(404, 'NOT_FOUND', 'Not found.');
  }

  // Pretend to be fetch.
  async function fetchImpl(url, init = {}) {
    // Turn the address into text.
    const text = String(url);
    // Cut off the server address and any fragment.
    const [pathAndQuery] = text.replace(BASE_URL, '').split('#');
    // Split the path from the query.
    const [path, queryText] = pathAndQuery.split('?');
    // Read the headers.
    const headers = init.headers || {};
    // Read the JSON body.
    // A photo upload sends a form instead of JSON.
    const isForm = typeof FormData !== 'undefined' && init.body instanceof FormData;
    // Read the body: the form itself, the JSON, or nothing.
    const body = isForm ? init.body : init.body ? JSON.parse(init.body) : {};
    // Expo's real network call (SDK 58) refuses a form part that is not text, a Blob or a File with bytes(),
    // such as the old { uri, name, type } shortcut. It fails before anything is sent, so the pretend one does too.
    if (isForm) {
      // Look at each part exactly as it was added (the test environment's own FormData turns objects into text).
      for (const [, value] of rawFormParts.get(init.body) || []) {
        // Text is fine, and so is a Blob or anything with bytes().
        const fine = typeof value === 'string' || (typeof Blob !== 'undefined' && value instanceof Blob) || (value && typeof value.bytes === 'function');
        // Anything else is refused the way Expo refuses it.
        if (!fine) throw new Error('Unsupported FormDataPart implementation');
      }
    }
    // Record the request so that tests can look at it.
    requests.push({ method: init.method || 'GET', path, query: parseQuery(queryText), headers: { ...headers }, body: init.body ? body : undefined, url: text });

    // Pretend that there is no connection.
    if (behaviour.offline) throw new TypeError('Network request failed');
    // Pretend that the server never answers (until the request is cancelled).
    if (behaviour.hang) {
      // Wait until the request is cancelled.
      await new Promise((resolve, reject) => {
        // Reject when the request is cancelled.
        if (init.signal) init.signal.addEventListener('abort', () => reject(Object.assign(new Error('Aborted'), { name: 'AbortError' })));
      });
    }
    // Send a prepared odd reply when a test asks for one.
    if (behaviour.rawReply) return behaviour.rawReply;

    // Will hold the reply.
    let reply;
    // Try to work out the reply.
    try {
      // Ask the router.
      reply = route(init.method || 'GET', path, parseQuery(queryText), headers, body);
    } catch (error) {
      // A known error becomes an error reply.
      if (error.status) reply = fail(error.status, error.code, error.message, error.details && error.details.length ? error.details : undefined);
      // Anything else is a real mistake: pass it on.
      else throw error;
    }
    // Turn the reply into text.
    const payload = JSON.stringify(reply.body);
    // Return something shaped like a fetch reply.
    return { ok: reply.status >= 200 && reply.status < 300, status: reply.status, headers: { get: () => null }, text: async () => payload };
  }

  // What the pretend server offers to the tests.
  return {
    // Its address.
    baseUrl: BASE_URL,
    // Its fetch function.
    fetch: fetchImpl,
    // The record of requests.
    requests,
    // Its users.
    users,
    // Its login tokens.
    tokens,
    // The misbehaviour switches.
    behaviour,
    // Every claim sent so far.
    claims: claimStore.claims,
    /** Play the administrator: approve or reject a claim (decision is 'APPROVE' or 'REJECT'). */
    decideClaim: claimStore.decide,
    /** Make every saved login invalid (as if it had expired). */
    expireAllTokens: () => tokens.clear(),
  };
}
