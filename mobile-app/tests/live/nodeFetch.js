// A tiny stand-in for `fetch` that really sends HTTP requests, for the live tests only.
// (React Native's test environment replaces the real fetch.) The app's client calls it
// exactly as it would call fetch, so everything except the final "send the bytes" step is the real code.
const http = require('http');
const https = require('https');

module.exports = function nodeFetch(url, init = {}) {
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    const transport = target.protocol === 'https:' ? https : http;
    const request = transport.request(
      target,
      { method: init.method || 'GET', headers: init.headers || {}, agent: false },
      (response) => {
        const chunks = [];
        response.on('data', (chunk) => chunks.push(chunk));
        response.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          resolve({
            ok: response.statusCode >= 200 && response.statusCode < 300,
            status: response.statusCode,
            headers: { get: (name) => response.headers[String(name).toLowerCase()] ?? null },
            text: async () => text,
          });
        });
      }
    );
    request.on('error', (error) => reject(new TypeError(`Network request failed: ${error.message}`)));
    if (init.signal) init.signal.addEventListener('abort', () => request.destroy(Object.assign(new Error('Aborted'), { name: 'AbortError' })));
    if (init.body) request.write(init.body);
    request.end();
  });
};
