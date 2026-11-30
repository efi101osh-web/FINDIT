import { ApiError } from './ApiError';
import { getApiUrl } from './config';

// The ONE place the app talks to the server (D-012: a small `fetch` wrapper, no Axios).
// It adds the login token, reads the server's standard reply, and turns every failure into an
// ApiError with a message a person can understand:
//   no connection / server off  -> code NETWORK
//   no answer in time           -> code TIMEOUT
//   the server's own refusal    -> its status, code and message (and the fields it names)
//   a reply that is not FINDIT's -> code BAD_RESPONSE
// The token is only ever sent to the server's address, and is never written to a log.

const DEFAULT_TIMEOUT_MS = 15000;

const state = { baseUrl: null, fetchImpl: null, timeoutMs: DEFAULT_TIMEOUT_MS, token: null, onUnauthorized: null };

/** Tests (and nothing else) use this to point the client at a pretend server. */
export function configure(options = {}) {
  Object.assign(state, options);
}

export function resetClient() {
  Object.assign(state, { baseUrl: null, fetchImpl: null, timeoutMs: DEFAULT_TIMEOUT_MS, token: null, onUnauthorized: null });
}

export const setToken = (token) => {
  state.token = token || null;
};
export const getToken = () => state.token;

/** Called when the server says the saved login is no longer valid (expired, or the account was suspended). */
export const setUnauthorizedHandler = (handler) => {
  state.onUnauthorized = handler || null;
};

export const apiBaseUrl = () => state.baseUrl || getApiUrl();

export function queryString(query = {}) {
  const parts = [];
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  }
  return parts.length > 0 ? `?${parts.join('&')}` : '';
}

const waitText = (seconds) => (seconds < 90 ? `${Math.max(1, Math.round(seconds))} seconds` : `${Math.ceil(seconds / 60)} minutes`);

async function readJson(response) {
  try {
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  } catch (error) {
    return null;
  }
}

/** Sends one request. Returns { data, meta } on success, or throws an ApiError. */
export async function request(method, path, { query, body, auth = true } = {}) {
  const url = `${apiBaseUrl()}${path}${queryString(query)}`;
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const sentToken = auth ? state.token : null;
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`;

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, state.timeoutMs);

  let response;
  let payload;
  try {
    response = await (state.fetchImpl || fetch)(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: controller.signal });
    payload = await readJson(response);
  } catch (error) {
    if (timedOut) throw new ApiError('The server took too long to answer. Check your connection and try again.', { code: 'TIMEOUT' });
    throw new ApiError('Could not reach the server. Check that the server is running and that your phone is on the same Wi-Fi as the computer.', { code: 'NETWORK' });
  } finally {
    clearTimeout(timer);
  }

  if (response.ok && payload && payload.success === true) return { data: payload.data, meta: payload.meta };

  let error;
  if (payload && payload.success === false && payload.error && typeof payload.error.message === 'string') {
    const retry = Number(response.headers && response.headers.get && response.headers.get('Retry-After'));
    const retryAfterSeconds = Number.isFinite(retry) && retry > 0 ? retry : null;
    const message = response.status === 429 && retryAfterSeconds ? `Too many attempts. Please wait about ${waitText(retryAfterSeconds)} and try again.` : payload.error.message;
    error = new ApiError(message, { status: response.status, code: payload.error.code || 'UNKNOWN', details: payload.error.details || [], retryAfterSeconds });
  } else {
    error = new ApiError(`The server sent a reply the app could not read (error ${response.status}). Is this the FINDIT server?`, { status: response.status, code: 'BAD_RESPONSE' });
  }
  if (response.status === 401 && error.code === 'UNAUTHENTICATED' && sentToken && state.onUnauthorized) state.onUnauthorized(error);
  throw error;
}

export const get = (path, options = {}) => request('GET', path, options);
export const post = (path, body, options = {}) => request('POST', path, { ...options, body });
export const patch = (path, body, options = {}) => request('PATCH', path, { ...options, body });
