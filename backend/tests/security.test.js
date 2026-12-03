// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Tests for the security headers (Helmet) and the CORS allow-list.
// Test IDs refer to documentation/TEST_PLAN.md.

// Load the library that sends fake web requests to the app.
const request = require('supertest');
// Load the test app builder.
const { makeTestApp } = require('./helpers/testConfig');

// A website that is allowed to call the API.
const ALLOWED = 'https://dash.example.com';
// A test app that allows that website and the local dashboard.
const app = makeTestApp({ CORS_ORIGINS: `${ALLOWED}, http://localhost:5173/` });

// Tests for the safety headers.
describe('security headers (Helmet)', () => {
  // Check that every response carries the browser-protection headers.
  test('T-SEC-01: every response carries the standard browser-protection headers', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBeDefined();
    expect(res.headers['content-security-policy']).toBeDefined();
    expect(res.headers['strict-transport-security']).toBeDefined();
    expect(res.headers['referrer-policy']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  // Check that error responses carry them too.
  test('the headers are also present on error responses', async () => {
    const res = await request(app).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});

// Tests for the allowed-websites list.
describe('CORS allow-list', () => {
  // Check that an allowed website may read the reply.
  test('T-SEC-02: an allowed website is told it may read the reply', async () => {
    const res = await request(app).get('/api/v1/health').set('Origin', ALLOWED);
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe(ALLOWED);
  });

  // Check that a trailing slash in the setting still works.
  test('an entry written with a trailing slash in the settings still works', async () => {
    const res = await request(app).get('/api/v1/health').set('Origin', 'http://localhost:5173');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  // Check that any other website gets no permission headers.
  test('T-SEC-02: any other website gets no permission headers, so a browser blocks it', async () => {
    const res = await request(app).get('/api/v1/health').set('Origin', 'https://evil.example.org');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  // Check that a lookalike of an allowed address is not allowed.
  test('a lookalike of an allowed origin is not allowed', async () => {
    for (const origin of [`${ALLOWED}.evil.org`, 'https://dash.example.com:8443', 'http://dash.example.com']) {
      const res = await request(app).get('/api/v1/health').set('Origin', origin);
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    }
  });

  // Check that requests with no Origin are not affected.
  test('requests with no Origin (mobile app, Postman, curl) are not affected', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  // Check that a preflight check from an allowed website is approved.
  test('a browser "preflight" check from an allowed website is approved for our methods and headers', async () => {
    const res = await request(app)
      .options('/api/v1/health')
      .set('Origin', ALLOWED)
      .set('Access-Control-Request-Method', 'PATCH')
      .set('Access-Control-Request-Headers', 'Authorization, Content-Type');

    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe(ALLOWED);
    expect(res.headers['access-control-allow-methods']).toContain('PATCH');
    expect(res.headers['access-control-allow-headers']).toMatch(/Authorization/i);
  });

  // Check that a preflight from any other website is not approved.
  test('a preflight from any other website is not approved', async () => {
    const res = await request(app)
      .options('/api/v1/health')
      .set('Origin', 'https://evil.example.org')
      .set('Access-Control-Request-Method', 'PATCH');

    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  // Check that cookies are never allowed across sites.
  test('cookies are never allowed cross-site (we use tokens, not cookies)', async () => {
    const res = await request(app).get('/api/v1/health').set('Origin', ALLOWED);
    expect(res.headers['access-control-allow-credentials']).toBeUndefined();
  });
});
