// Runs before every test file.
// The phone's safe-area measurements do not exist in a test, so use the library's own stand-in.
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

// The phone's secure storage, as a simple in-memory box.
jest.mock('expo-secure-store', () => {
  const box = new Map();
  return {
    __box: box,
    getItemAsync: jest.fn(async (key) => (box.has(key) ? box.get(key) : null)),
    setItemAsync: jest.fn(async (key, value) => {
      box.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key) => {
      box.delete(key);
    }),
  };
});

// Extra checks such as expect(element).toBeOnTheScreen() and .toHaveProp(...)
expect.extend(require('@testing-library/react-native/matchers'));

// Every test starts with the same sample reports, a fresh PRETEND SERVER that the app's real client
// talks to, an empty secure-storage box, a logged-in test token, and a fresh list of places.
beforeEach(() => {
  require('../fakes/store').resetPreviewStore();
  require('expo-secure-store').__box.clear();
  const client = require('../../src/api/client');
  const server = require('../fakes/fakeServer').createFakeServer();
  client.resetClient();
  client.configure({ baseUrl: server.baseUrl, fetchImpl: server.fetch });
  client.setToken('test-token');
  global.fakeServer = server;
  require('../../src/hooks/useOptions').resetOptionsCache();
});
