// Load the error type used for every failure.
import { ApiError } from './ApiError';
// Load the function that works out the server address.
import { getApiUrl } from './config';

// The ONE place the app talks to the server (D-012: a small `fetch` wrapper, no Axios).
// It adds the login token, reads the server's standard reply, and turns every failure into an
// ApiError with a message a person can understand:
//   no connection / server off  -> code NETWORK
//   no answer in time           -> code TIMEOUT
//   the server's own refusal    -> its status, code and message (and the fields it names)
//   a reply that is not FINDIT's -> code BAD_RESPONSE
// The token is only ever sent to the server's address, and is never written to a log.

// How long to wait for the server before giving up (15 seconds).
const DEFAULT_TIMEOUT_MS = 15000;

// The client's settings, kept in one place: address, test hooks, timeout, token and 401 handler.
const state = { baseUrl: null, fetchImpl: null, timeoutMs: DEFAULT_TIMEOUT_MS, token: null, onUnauthorized: null };

/** Tests (and nothing else) use this to point the client at a pretend server. */
export function configure(options = {}) {
  // Overwrite the chosen settings.
  Object.assign(state, options);
}

// Put every setting back to its starting value (tests use this).
export function resetClient() {
  // Reset all the settings.
  Object.assign(state, { baseUrl: null, fetchImpl: null, timeoutMs: DEFAULT_TIMEOUT_MS, token: null, onUnauthorized: null });
}

// Remember the login token (or clear it when empty).
export const setToken = (token) => {
  // Store the token; no token means null.
  state.token = token || null;
};
// Read the current token.
export const getToken = () => state.token;

/** Called when the server says the saved login is no longer valid (expired, or the account was suspended). */
export const setUnauthorizedHandler = (handler) => {
  // Remember the function to call when the server rejects the login.
  state.onUnauthorized = handler || null;
};

// The server address: a test override, or the normal address.
export const apiBaseUrl = () => state.baseUrl || getApiUrl();

// Turn an object of search options into text such as ?a=1&b=2.
export function queryString(query = {}) {
  // Start with no parts.
  const parts = [];
  // Look at each option in turn.
  for (const [key, value] of Object.entries(query)) {
    // Skip options that are empty.
    if (value === undefined || value === null || value === '') continue;
    // Add a safely encoded key=value part.
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  }
  // Join the parts, or return nothing when there are none.
  return parts.length > 0 ? `?${parts.join('&')}` : '';
}

// Turn a number of seconds into friendly text such as "30 seconds" or "2 minutes".
const waitText = (seconds) => (seconds < 90 ? `${Math.max(1, Math.round(seconds))} seconds` : `${Math.ceil(seconds / 60)} minutes`);

// Read the reply body as JSON; return null when it is not JSON.
async function readJson(response) {
  // Try to read the text and parse it.
  try {
    // Read the body as text.
    const text = await response.text();
    // Parse it as JSON, or return nothing when it is empty.
    return text ? JSON.parse(text) : null;
  } catch (error) {
    // If anything fails, treat the body as missing.
    return null;
  }
}

/** Sends one request. Returns { data, meta } on success, or throws an ApiError. */
export async function request(method, path, { query, body, form, auth = true, timeoutMs } = {}) {
  // Build the full web address: server address, path and options.
  const url = `${apiBaseUrl()}${path}${queryString(query)}`;
  // Say that we want JSON back.
  const headers = { Accept: 'application/json' };
  // Say that we are sending JSON when there is a body. (A form with a file sets its own type.)
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  // Only use the saved token when this request needs a login.
  const sentToken = auth ? state.token : null;
  // Attach the token as a Bearer header.
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`;

  // Make a controller that can cancel the request.
  const controller = new AbortController();
  // Remember whether a cancel was caused by the timer.
  let timedOut = false;
  // Start a timer that cancels the request when it takes too long.
  const timer = setTimeout(() => {
    // Mark that the wait ran out.
    timedOut = true;
    // Cancel the request.
    controller.abort();
  }, timeoutMs || state.timeoutMs);

  // Will hold the server's reply.
  let response;
  // Will hold the reply's JSON content.
  let payload;
  // Send the request and read the reply.
  try {
    // Send the request (a test may swap in a pretend fetch).
    response = await (state.fetchImpl || fetch)(url, { method, headers, body: form !== undefined ? form : body === undefined ? undefined : JSON.stringify(body), signal: controller.signal });
    // Read the reply body.
    payload = await readJson(response);
  } catch (error) {
    // If the timer stopped it, say the server was too slow.
    if (timedOut) throw new ApiError('The server took too long to answer. Check your connection and try again.', { code: 'TIMEOUT' });
    // Otherwise the server could not be reached at all.
    throw new ApiError('Could not reach the server. Check that the server is running and that your phone is on the same Wi-Fi as the computer.', { code: 'NETWORK' });
  } finally {
    // Stop the timer whether or not it worked.
    clearTimeout(timer);
  }

  // A good FINDIT reply: hand back the data and the extra details.
  if (response.ok && payload && payload.success === true) return { data: payload.data, meta: payload.meta };

  // Will hold the error to throw.
  let error;
  // The server sent its standard error reply.
  if (payload && payload.success === false && payload.error && typeof payload.error.message === 'string') {
    // Read how many seconds the server asks us to wait (rate limit).
    const retry = Number(response.headers && response.headers.get && response.headers.get('Retry-After'));
    // Keep it only if it is a sensible positive number.
    const retryAfterSeconds = Number.isFinite(retry) && retry > 0 ? retry : null;
    // For a 429, use a friendly "please wait" sentence instead of the server's text.
    const message = response.status === 429 && retryAfterSeconds ? `Too many attempts. Please wait about ${waitText(retryAfterSeconds)} and try again.` : payload.error.message;
    // Build the error with the server's status, code and field details.
    error = new ApiError(message, { status: response.status, code: payload.error.code || 'UNKNOWN', details: payload.error.details || [], retryAfterSeconds });
  } else {
    // Not a FINDIT reply (wrong address, or a different server).
    error = new ApiError(`The server sent a reply the app could not read (error ${response.status}). Is this the FINDIT server?`, { status: response.status, code: 'BAD_RESPONSE' });
  }
  // On an expired or suspended login, tell the app so it can sign the person out.
  if (response.status === 401 && error.code === 'UNAUTHENTICATED' && sentToken && state.onUnauthorized) state.onUnauthorized(error);
  // Throw the error to the caller.
  throw error;
}

// Shortcut for GET requests.
export const get = (path, options = {}) => request('GET', path, options);
// Shortcut for POST requests.
export const post = (path, body, options = {}) => request('POST', path, { ...options, body });
// Shortcut for sending a form with a file (a photo). Photos are big, so it waits longer.
export const postForm = (path, form, options = {}) => request('POST', path, { timeoutMs: 60000, ...options, form });
// Shortcut for PATCH requests.
export const patch = (path, body, options = {}) => request('PATCH', path, { ...options, body });
