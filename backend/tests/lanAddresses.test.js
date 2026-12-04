// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// The helper that finds this computer's local-network addresses (no database needed).

// Load the helper.
const { lanAddresses } = require('../src/utils/lanAddresses');

// Tests for lanAddresses.
describe('lanAddresses', () => {
  // A made-up list shaped like what Node gives back.
  const fake = {
    // The computer's own loopback address: never useful on a phone.
    lo: [{ family: 'IPv4', address: '127.0.0.1', internal: true }],
    // A normal Wi-Fi connection with both an IPv4 and an IPv6 address.
    'Wi-Fi': [
      { family: 'IPv6', address: 'fe80::1', internal: false },
      { family: 'IPv4', address: '192.168.0.197', internal: false },
    ],
    // A virtual adapter; it is still listed, so the person can choose.
    'vEthernet (WSL)': [{ family: 'IPv4', address: '172.20.48.1', internal: false }],
    // An adapter with no network: it gave itself a 169.254 address.
    Ethernet: [{ family: 'IPv4', address: '169.254.10.5', internal: false }],
    // Some Node versions report the family as the number 4.
    Hotspot: [{ family: 4, address: '10.222.95.3', internal: false }],
  };

  // Keeps the useful addresses and drops the rest.
  test('keeps real IPv4 addresses and drops loopback, IPv6 and 169.254 ones', () => {
    // Run the helper on the made-up list.
    expect(lanAddresses(fake)).toEqual([
      { name: 'Wi-Fi', address: '192.168.0.197' },
      { name: 'vEthernet (WSL)', address: '172.20.48.1' },
      { name: 'Hotspot', address: '10.222.95.3' },
    ]);
  });

  // No network at all.
  test('gives an empty list when there is no network', () => {
    // An empty computer, and one whose connection has no entries.
    expect(lanAddresses({})).toEqual([]);
    expect(lanAddresses({ 'Wi-Fi': undefined })).toEqual([]);
  });

  // The real computer.
  test('works on the real computer without throwing', () => {
    // It returns a list; what is in it depends on the machine running the test.
    expect(Array.isArray(lanAddresses())).toBe(true);
  });
});
