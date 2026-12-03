// The network layer: what it sends and how it turns replies into errors.
import { describe, expect, it, vi, afterEach } from 'vitest';
// Load the code under test.
import { request, tokenStore, ApiError, setSignedOutHandler } from '../src/api/client';

// A reply the way fetch gives it.
const reply = (status, body) => ({ ok: status < 400, status, json: async () => body });

// After each test, put the real fetch back.
afterEach(() => {
  // Remove the stand-in.
  vi.unstubAllGlobals();
  // Forget the "signed out" handler.
  setSignedOutHandler(() => {});
});

// Tests for request().
describe('request', () => {
  // Empty options are left out of the address.
  it('puts only filled-in options in the address', async () => {
    // A stand-in that records the address.
    const fetchStub = vi.fn(async () => reply(200, { success: true, data: [] }));
    // Use it.
    vi.stubGlobal('fetch', fetchStub);
    // Ask for a list with some empty options.
    await request('/admin/items', { query: { q: '', status: 'CLOSED', page: 2, reportType: undefined, x: null } });
    // Only the filled-in ones are in the address.
    expect(fetchStub.mock.calls[0][0]).toBe('http://localhost:4000/api/v1/admin/items?status=CLOSED&page=2');
  });

  // The login token is sent when there is one.
  it('sends the saved login token, and none when there is none', async () => {
    // A stand-in that records the options.
    const fetchStub = vi.fn(async () => reply(200, { success: true, data: {} }));
    // Use it.
    vi.stubGlobal('fetch', fetchStub);
    // No token saved yet.
    await request('/x');
    // No Authorization header.
    expect(fetchStub.mock.calls[0][1].headers.Authorization).toBeUndefined();
    // Save a token.
    tokenStore.set('abc');
    // Ask again.
    await request('/x');
    // Now it is sent.
    expect(fetchStub.mock.calls[1][1].headers.Authorization).toBe('Bearer abc');
  });

  // A JSON body is sent with the right header.
  it('sends a body as JSON', async () => {
    // A stand-in that records the options.
    const fetchStub = vi.fn(async () => reply(200, { success: true, data: {} }));
    // Use it.
    vi.stubGlobal('fetch', fetchStub);
    // Send something.
    await request('/x', { method: 'PATCH', body: { a: 1 } });
    // The options.
    const options = fetchStub.mock.calls[0][1];
    // The right method, header and body.
    expect([options.method, options.headers['Content-Type'], options.body]).toEqual(['PATCH', 'application/json', '{"a":1}']);
  });

  // Success: data and paging details come back.
  it('returns the data and the paging details', async () => {
    // A stand-in with a list reply.
    vi.stubGlobal('fetch', vi.fn(async () => reply(200, { success: true, data: [1, 2], meta: { page: 1 } })));
    // Ask.
    expect(await request('/x')).toEqual({ data: [1, 2], meta: { page: 1 } });
  });

  // A refusal becomes an ApiError with the server's code and message.
  it('turns an error reply into an ApiError', async () => {
    // A stand-in that refuses.
    vi.stubGlobal('fetch', vi.fn(async () => reply(409, { success: false, error: { code: 'INVALID_STATE_TRANSITION', message: 'Not allowed.' } })));
    // Ask and catch.
    const error = await request('/x').catch((caught) => caught);
    // It is the right kind of error with the right parts.
    expect(error).toBeInstanceOf(ApiError);
    expect([error.status, error.code, error.message]).toEqual([409, 'INVALID_STATE_TRANSITION', 'Not allowed.']);
  });

  // A reply that is not the expected JSON is still reported safely.
  it('reports a reply that is not JSON without crashing', async () => {
    // A stand-in whose body cannot be read.
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 502, json: async () => { throw new Error('not json'); } })));
    // Ask and catch.
    const error = await request('/x').catch((caught) => caught);
    // A plain message and the status.
    expect([error.status, error.code]).toEqual([502, 'SERVER_ERROR']);
  });

  // The server cannot be reached.
  it('explains when the server cannot be reached', async () => {
    // A stand-in that fails like a dead network.
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    // Ask and catch.
    const error = await request('/x').catch((caught) => caught);
    // A plain message the screen can show.
    expect([error.status, error.code]).toEqual([0, 'NETWORK_ERROR']);
    // It tells the person what to check.
    expect(error.message).toMatch(/backend is running/);
  });

  // A server that never answers.
  it('gives up after the time limit', async () => {
    // A stand-in that never answers, but stops when asked to.
    vi.stubGlobal('fetch', vi.fn((url, options) => new Promise((resolve, reject) => {
      // When the request is cancelled, fail the way a browser does.
      options.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    })));
    // Ask with a very short limit.
    const error = await request('/x', { timeoutMs: 20 }).catch((caught) => caught);
    // It was reported as a time-out.
    expect(error.code).toBe('TIMEOUT');
  });

  // A login that stops working signs the person out; a wrong password does not.
  it('signs out when a saved login stops working, but not on a wrong password', async () => {
    // A handler that records the call.
    const signedOut = vi.fn();
    // Register it.
    setSignedOutHandler(signedOut);
    // The server says the token is no good.
    vi.stubGlobal('fetch', vi.fn(async () => reply(401, { success: false, error: { code: 'UNAUTHENTICATED', message: 'Please log in.' } })));
    // No token: this is just a failed request, not an expired login.
    await request('/auth/login', { method: 'POST', body: {} }).catch(() => {});
    // Nobody was signed out.
    expect(signedOut).not.toHaveBeenCalled();
    // Save a token and try again.
    tokenStore.set('old');
    // The same refusal.
    await request('/admin/overview').catch(() => {});
    // Now the person is signed out.
    expect(signedOut).toHaveBeenCalledTimes(1);
  });
});
