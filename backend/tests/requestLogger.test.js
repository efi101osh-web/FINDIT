// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Tests for the one-line-per-request log used while developing. No database is needed.

// Load the library that sends fake web requests to the app.
const request = require('supertest');
// Load the tool that lets us make fake request and reply objects.
const { EventEmitter } = require('events');
// Load the logger under test.
const createRequestLogger = require('../src/middleware/requestLogger');
// Load the test settings helpers.
const { makeTestApp } = require('./helpers/testConfig');

// Makes a fake reply object that can announce "finish" and "close" like a real one.
const fakeReply = (statusCode = 200) => Object.assign(new EventEmitter(), { statusCode });

// Tests for the logger on its own.
describe('createRequestLogger', () => {
  // A normal request prints method, path, status and time.
  test('prints the method, path, status and time of a request that got a reply', () => {
    // Collect what is printed.
    const lines = [];
    // A clock that moves 25 ms between the start and the end.
    const times = [1000, 1025];
    // Build the logger with the fake printer and clock.
    const log = createRequestLogger({ write: (line) => lines.push(line), now: () => times.shift() });
    // A fake request and reply.
    const res = fakeReply(201);
    // Run the logger for a POST.
    log({ method: 'POST', originalUrl: '/api/v1/uploads/images' }, res, () => {});
    // The reply is sent, then the connection closes (as in real life).
    res.emit('finish');
    // Closing after a reply must not print a second line.
    res.emit('close');
    // One line with the details.
    expect(lines).toEqual(['POST /api/v1/uploads/images 201 25ms']);
  });

  // A request that never got a reply is reported as dropped.
  test('reports a connection that closed before any reply', () => {
    // Collect what is printed.
    const lines = [];
    // Build the logger with the fake printer and a steady clock.
    const log = createRequestLogger({ write: (line) => lines.push(line), now: () => 5 });
    // A fake reply that never finishes.
    const res = fakeReply();
    // Run the logger.
    log({ method: 'POST', originalUrl: '/api/v1/uploads/images' }, res, () => {});
    // The connection closes with no reply.
    res.emit('close');
    // It says the connection was dropped.
    expect(lines).toEqual(['POST /api/v1/uploads/images CONNECTION DROPPED before a reply (0ms)']);
  });

  // The log must never contain private things.
  test('never prints the search words, the token or the password', () => {
    // Collect what is printed.
    const lines = [];
    // Build the logger.
    const log = createRequestLogger({ write: (line) => lines.push(line) });
    // A request that carries private things in several places.
    const req = {
      method: 'POST',
      originalUrl: '/api/v1/auth/login?q=secret-search',
      headers: { authorization: 'Bearer SECRET-TOKEN' },
      body: { password: 'SECRET-PASSWORD' },
      ip: '10.1.2.3',
    };
    // A fake reply.
    const res = fakeReply(200);
    // Run the logger and finish the request.
    log(req, res, () => {});
    // The reply is sent.
    res.emit('finish');
    // Join everything that was printed.
    const printed = lines.join('\n');
    // None of the private values appears.
    for (const secret of ['secret-search', 'SECRET-TOKEN', 'SECRET-PASSWORD', '10.1.2.3']) expect(printed).not.toContain(secret);
    // The path itself is there, without the part after "?".
    expect(printed).toContain('POST /api/v1/auth/login 200');
  });

  // The logger must pass the request on.
  test('passes the request on to the next step', () => {
    // Remember whether the next step ran.
    const next = jest.fn();
    // Run the logger.
    createRequestLogger({ write: () => {} })({ method: 'GET', originalUrl: '/x' }, fakeReply(), next);
    // It was called once.
    expect(next).toHaveBeenCalledTimes(1);
  });
});

// Tests for how the app switches the logger on.
describe('the request log inside the app', () => {
  // In development mode every request is printed.
  test('prints a line for each request in development mode', async () => {
    // Collect what is printed.
    const lines = [];
    // Build a development-mode app that prints into our list.
    const app = makeTestApp({ NODE_ENV: 'development' }, { requestLog: (line) => lines.push(line) });
    // Send a health request.
    await request(app).get('/api/v1/health');
    // One line was printed for it.
    expect(lines).toHaveLength(1);
    // It names the request and the result.
    expect(lines[0]).toMatch(/^GET \/api\/v1\/health 200 \d+ms$/);
  });

  // In test mode nothing is printed (so test output stays clean).
  test('prints nothing in test mode', async () => {
    // Collect what is printed.
    const lines = [];
    // Build a test-mode app with the same printer.
    const app = makeTestApp({}, { requestLog: (line) => lines.push(line) });
    // Send a health request.
    await request(app).get('/api/v1/health');
    // Nothing was printed.
    expect(lines).toEqual([]);
  });
});
