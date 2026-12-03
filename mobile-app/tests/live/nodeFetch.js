// A tiny stand-in for `fetch` that really sends HTTP requests, for the live tests only.
// (React Native's test environment replaces the real fetch.) The app's client calls it
// exactly as it would call fetch, so everything except the final "send the bytes" step is the real code.
const http = require('http');
// Load Node's secure web tools.
const https = require('https');

// A function with the same shape as fetch.
module.exports = function nodeFetch(url, init = {}) {
  // Wrap the request in a promise.
  return new Promise((resolve, reject) => {
    // Read the address.
    const target = new URL(url);
    // Use the secure or the plain tool, depending on the address.
    const transport = target.protocol === 'https:' ? https : http;
    // Start the request.
    const request = transport.request(
      target,
      { method: init.method || 'GET', headers: init.headers || {}, agent: false },
      (response) => {
        // Collect the pieces of the reply here.
        const chunks = [];
        // Add each piece as it arrives.
        response.on('data', (chunk) => chunks.push(chunk));
        // When the reply is complete,
        response.on('end', () => {
          // join the pieces into text,
          const text = Buffer.concat(chunks).toString('utf8');
          // and hand back something shaped like a fetch reply.
          resolve({
            ok: response.statusCode >= 200 && response.statusCode < 300,
            status: response.statusCode,
            headers: { get: (name) => response.headers[String(name).toLowerCase()] ?? null },
            text: async () => text,
          });
        });
      }
    );
    // If the request fails, report it as a network error.
    request.on('error', (error) => reject(new TypeError(`Network request failed: ${error.message}`)));
    // Cancel the request when asked to.
    if (init.signal) init.signal.addEventListener('abort', () => request.destroy(Object.assign(new Error('Aborted'), { name: 'AbortError' })));
    // Send the body when there is one.
    if (init.body) request.write(init.body);
    // Finish sending.
    request.end();
  });
};
