import { apiBaseUrl, configure, get, getToken, patch, post, queryString, request, setToken, setUnauthorizedHandler } from '../src/api/client';
import { ApiError } from '../src/api/ApiError';

const lastRequest = () => fakeServer.requests[fakeServer.requests.length - 1];
const reply = (status, body, headers = {}) => ({ ok: status >= 200 && status < 300, status, headers: { get: (name) => headers[name] ?? null }, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) });
const failure = async (promise) => promise.then(() => null, (error) => error);

describe('queryString', () => {
  test('is empty when there is nothing to send', () => {
    expect(queryString()).toBe('');
    expect(queryString({})).toBe('');
  });
  test('leaves out empty values, and sends the rest', () => {
    expect(queryString({ q: 'head', page: 2, colour: '', category: undefined, status: null, sort: 'newest' })).toBe('?q=head&page=2&sort=newest');
  });
  test('writes spaces, symbols and non-English letters safely', () => {
    expect(queryString({ q: 'black headphones' })).toBe('?q=black%20headphones');
    expect(queryString({ q: 'a&b=c#d?e' })).toBe('?q=a%26b%3Dc%23d%3Fe');
    expect(queryString({ q: 'café' })).toBe('?q=caf%C3%A9');
  });
  test('zero is a real value, not "empty"', () => {
    expect(queryString({ page: 0 })).toBe('?page=0');
  });
});

describe('a successful request', () => {
  test('returns the data and the paging information', async () => {
    const { data, meta } = await get('/items', { query: { limit: 2 } });
    expect(data).toHaveLength(2);
    expect(meta).toMatchObject({ page: 1, limit: 2 });
  });
  test('goes to the configured server address, with the path and query', async () => {
    await get('/items', { query: { q: 'head', reportType: 'LOST' } });
    expect(lastRequest().url).toBe('http://fake.server/api/v1/items?q=head&reportType=LOST');
    expect(apiBaseUrl()).toBe('http://fake.server/api/v1');
  });
  test('asks for JSON, and sends a body as JSON only when there is one', async () => {
    await get('/health', { auth: false });
    expect(lastRequest().headers.Accept).toBe('application/json');
    expect(lastRequest().headers['Content-Type']).toBeUndefined();
    await patch('/users/me', { fullName: 'Amina Y' });
    expect(lastRequest().headers['Content-Type']).toBe('application/json');
    expect(lastRequest().body).toEqual({ fullName: 'Amina Y' });
  });
});

describe('the login token', () => {
  test('is sent as a Bearer token when there is one', async () => {
    await get('/auth/me');
    expect(lastRequest().headers.Authorization).toBe('Bearer test-token');
  });
  test('is NOT sent when the request says it is public (login, health, options)', async () => {
    await get('/health', { auth: false });
    expect(lastRequest().headers.Authorization).toBeUndefined();
    await post('/auth/login', { email: 'amina.yusuf@example.com', password: 'Sunrise2026' }, { auth: false });
    expect(lastRequest().headers.Authorization).toBeUndefined();
  });
  test('is not sent when there is none, and never appears in the address', async () => {
    setToken(null);
    expect(getToken()).toBeNull();
    const error = await failure(get('/auth/me'));
    expect(error.status).toBe(401);
    expect(lastRequest().headers.Authorization).toBeUndefined();
    setToken('secret-token-123');
    await failure(get('/auth/me'));
    expect(lastRequest().url).not.toContain('secret-token-123');
  });
});

describe('the server refuses', () => {
  test('a rule it names: its message, status, code and the fields', async () => {
    const refusal = await failure(get('/items', { query: { limit: 500 } }));
    expect(refusal).toBeInstanceOf(ApiError);
    expect(refusal).toMatchObject({ status: 400, code: 'VALIDATION_ERROR', message: 'Some fields are invalid.' });
    expect(refusal.details).toEqual([{ field: 'limit', message: 'limit can be at most 50.' }]);
  });
  test('a missing thing: 404 with the server\'s wording', async () => {
    const error = await failure(get('/items/nope'));
    expect(error).toMatchObject({ status: 404, code: 'NOT_FOUND', message: 'Report not found.' });
  });
  test('a conflict: 409', async () => {
    const error = await failure(patch('/items/s5', { title: 'New title' }));
    expect(error).toMatchObject({ status: 409, code: 'CONFLICT' });
  });
});

describe('failures that never reach the server', () => {
  test('no connection: a plain message and the code NETWORK', async () => {
    fakeServer.behaviour.offline = true;
    const error = await failure(get('/health', { auth: false }));
    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe('NETWORK');
    expect(error.status).toBe(0);
    expect(error.message).toMatch(/Could not reach the server/);
    expect(error.message).toMatch(/same Wi-Fi/);
  });
  test('no answer in time: the code TIMEOUT', async () => {
    configure({ timeoutMs: 25 });
    fakeServer.behaviour.hang = true;
    const error = await failure(get('/health', { auth: false }));
    expect(error.code).toBe('TIMEOUT');
    expect(error.message).toMatch(/too long/);
  });
  test('a slow answer within the time limit is fine', async () => {
    configure({ timeoutMs: 5000 });
    expect((await get('/health', { auth: false })).data.status).toBe('ok');
  });
});

describe('replies that are not FINDIT\'s', () => {
  test.each([
    ['a web page', reply(200, '<html><body>Router login</body></html>')],
    ['an empty reply', reply(200, '')],
    ['JSON without the success marker', reply(200, { hello: 'world' })],
    ['a server error that is not JSON', reply(502, 'Bad gateway')],
  ])('%s is BAD_RESPONSE', async (name, rawReply) => {
    fakeServer.behaviour.rawReply = rawReply;
    const error = await failure(get('/health', { auth: false }));
    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe('BAD_RESPONSE');
    expect(error.message).toMatch(/could not read/);
  });
  test('a real server error reply (500) keeps the server\'s message', async () => {
    fakeServer.behaviour.rawReply = reply(500, { success: false, error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side.' } });
    const error = await failure(get('/health', { auth: false }));
    expect(error).toMatchObject({ status: 500, code: 'INTERNAL_ERROR', message: 'Something went wrong on our side.' });
  });
});

describe('too many requests (429)', () => {
  const limited = (seconds) => reply(429, { success: false, error: { code: 'RATE_LIMITED', message: 'Too many requests. Please wait a while and try again.' } }, seconds === null ? {} : { 'Retry-After': String(seconds) });
  test('says how long to wait, in seconds when short', async () => {
    fakeServer.behaviour.rawReply = limited(45);
    const error = await failure(post('/auth/login', {}, { auth: false }));
    expect(error).toMatchObject({ status: 429, code: 'RATE_LIMITED', retryAfterSeconds: 45 });
    expect(error.message).toBe('Too many attempts. Please wait about 45 seconds and try again.');
  });
  test('and in minutes when long', async () => {
    fakeServer.behaviour.rawReply = limited(850);
    const error = await failure(post('/auth/login', {}, { auth: false }));
    expect(error.message).toBe('Too many attempts. Please wait about 15 minutes and try again.');
  });
  test('with no waiting time given, the server\'s own message is used', async () => {
    fakeServer.behaviour.rawReply = limited(null);
    const error = await failure(post('/auth/login', {}, { auth: false }));
    expect(error.message).toBe('Too many requests. Please wait a while and try again.');
    expect(error.retryAfterSeconds).toBeNull();
  });
});

describe('an expired login (401 UNAUTHENTICATED)', () => {
  test('tells the app, once, so it can sign the person out', async () => {
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    fakeServer.expireAllTokens();
    const error = await failure(get('/items'));
    expect(error.code).toBe('UNAUTHENTICATED');
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][0]).toBe(error);
  });
  test('but a wrong password at login (401 INVALID_CREDENTIALS) is NOT an expired login', async () => {
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    const error = await failure(post('/auth/login', { email: 'amina.yusuf@example.com', password: 'wrong' }, { auth: false }));
    expect(error).toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS', message: 'Incorrect email or password.' });
    expect(handler).not.toHaveBeenCalled();
  });
  test('and with no token there is nothing to expire', async () => {
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    setToken(null);
    await failure(get('/items'));
    expect(handler).not.toHaveBeenCalled();
  });
  test('removing the handler is safe', async () => {
    setUnauthorizedHandler(jest.fn());
    setUnauthorizedHandler(null);
    fakeServer.expireAllTokens();
    expect((await failure(get('/items'))).code).toBe('UNAUTHENTICATED');
  });
});

test('request() is the one function underneath', async () => {
  expect((await request('GET', '/health', { auth: false })).data.database).toBe('connected');
});
