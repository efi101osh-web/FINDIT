// The one place that talks to the FINDIT backend over the network.

// The address of the backend: from VITE_API_URL when it is set, otherwise the laptop's own port 4000.
export const API_URL = String(import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1').replace(/\/+$/, '');

// How long to wait for the server before giving up (milliseconds).
const TIMEOUT_MS = 15000;
// The name the login token is stored under.
const TOKEN_KEY = 'findit_admin_token';

// Keeps the login token for this browser tab only (sessionStorage is wiped when the tab closes).
export const tokenStore = {
  // Read the token, or null when there is none (or the browser blocks storage).
  get() {
    // Try to read it.
    try {
      // Look it up.
      return window.sessionStorage.getItem(TOKEN_KEY);
    } catch {
      // Storage is not available: behave as if there is no token.
      return null;
    }
  },
  // Remember a token.
  set(token) {
    // Try to save it.
    try {
      // Save it.
      window.sessionStorage.setItem(TOKEN_KEY, token);
    } catch {
      // Storage is not available: the person will simply have to log in again after a reload.
    }
  },
  // Forget the token.
  clear() {
    // Try to remove it.
    try {
      // Remove it.
      window.sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      // Nothing to remove.
    }
  },
};

// An error with a stable code and a message that is safe to show on the screen.
export class ApiError extends Error {
  // Build the error from the HTTP status, the code, the message and any field details.
  constructor(status, code, message, details) {
    // Let the normal Error keep the message.
    super(message);
    // Label it for logs.
    this.name = 'ApiError';
    // The HTTP status (0 when the server was never reached).
    this.status = status;
    // The stable code, such as FORBIDDEN or NETWORK_ERROR.
    this.code = code;
    // Field-by-field problems, when the server sent them.
    this.details = details;
  }
}

// What to do when the server says the login is no longer good. The sign-in code sets this.
let onSignedOut = () => {};
// Lets the sign-in code say what should happen when a login stops working.
export function setSignedOutHandler(handler) {
  // Remember it.
  onSignedOut = handler;
}

// Turns an options object into "?a=1&b=2", leaving out anything empty.
function toQueryString(query) {
  // Collects the pairs that have a value.
  const params = new URLSearchParams();
  // Go through every option.
  for (const [key, value] of Object.entries(query || {})) {
    // Skip options that were not filled in.
    if (value === undefined || value === null || value === '') continue;
    // Keep the others.
    params.set(key, String(value));
  }
  // Join them up, or give nothing when there are none.
  const text = params.toString();
  // Add the question mark only when there is something after it.
  return text ? `?${text}` : '';
}

// Sends one request to the backend and returns { data, meta }, or throws an ApiError.
export async function request(path, { method = 'GET', body, query, timeoutMs = TIMEOUT_MS } = {}) {
  // The headers every request carries.
  const headers = { Accept: 'application/json' };
  // The person's login token, if they have one.
  const token = tokenStore.get();
  // Show the server who is asking.
  if (token) headers.Authorization = `Bearer ${token}`;
  // A body is sent as JSON.
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  // A switch that cancels the request if the server is too slow.
  const controller = new AbortController();
  // Pull the switch after the time limit.
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  // Will hold the server's answer.
  let response;
  // Try the request.
  try {
    // Send the request.
    response = await fetch(`${API_URL}${path}${toQueryString(query)}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    // The time limit was reached.
    if (error && error.name === 'AbortError') throw new ApiError(0, 'TIMEOUT', 'The server took too long to answer. Please try again.');
    // The server could not be reached at all.
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server. Check that the backend is running.');
  } finally {
    // The request has finished, so the time limit is no longer needed.
    clearTimeout(timer);
  }

  // Read the reply as JSON; anything else becomes an empty reply.
  const payload = await response.json().catch(() => null);

  // The server said no.
  if (!response.ok || !payload || payload.success !== true) {
    // The parts of the error reply, with safe fallbacks.
    const error = (payload && payload.error) || {};
    // A login that stopped working (expired, or the account was suspended) signs the person out.
    if (token && (error.code === 'UNAUTHENTICATED' || error.code === 'ACCOUNT_SUSPENDED')) onSignedOut();
    // Report the problem.
    throw new ApiError(response.status, error.code || 'SERVER_ERROR', error.message || 'Something went wrong on the server.', error.details);
  }
  // Hand back the data, and the paging details for lists.
  return { data: payload.data, meta: payload.meta };
}
