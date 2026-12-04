// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Finds the addresses this computer has on the local network, so the server can print the one
// to type on a phone. (Computers often have several: Wi-Fi, a virtual machine, WSL...)

// Load Node's built-in network information.
const os = require('os');

// Lists the local-network IPv4 addresses. `interfaces` is passed in by tests; normally it is the real list.
function lanAddresses(interfaces = os.networkInterfaces()) {
  // Collects the answers.
  const found = [];
  // Go through every network connection of the computer.
  for (const [name, entries] of Object.entries(interfaces)) {
    // Go through the addresses of that connection.
    for (const entry of entries || []) {
      // Keep only normal IPv4 addresses (some Node versions say 4, others say "IPv4").
      const isIpv4 = entry.family === 'IPv4' || entry.family === 4;
      // Skip the computer's own loopback address (127.x) and the "no network" addresses (169.254.x).
      if (!isIpv4 || entry.internal || entry.address.startsWith('169.254.')) continue;
      // Keep this one, with the name of the connection it belongs to.
      found.push({ name, address: entry.address });
    }
  }
  // Hand back the list.
  return found;
}

// Make this helper available to other files.
module.exports = { lanAddresses };
