// Runs before every test file.
// The phone's safe-area measurements do not exist in a test, so use the library's own stand-in.
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

// The phone's secure storage, as a simple in-memory box.
jest.mock('expo-secure-store', () => {
  // The in-memory box.
  const box = new Map();
  // Hand back the pretend module.
  return {
    // Expose the box so that tests can look inside.
    __box: box,
    // Read an item (nothing when it is missing).
    getItemAsync: jest.fn(async (key) => (box.has(key) ? box.get(key) : null)),
    // Save an item.
    setItemAsync: jest.fn(async (key, value) => {
      // Save it in the box.
      box.set(key, value);
    }),
    // Delete an item.
    deleteItemAsync: jest.fn(async (key) => {
      // Remove it from the box.
      box.delete(key);
    }),
  };
});

// The camera and gallery picker does not exist in tests, so a pretend one is used.
// A test sets what the person "picks" with __next(...) and can look at how it was called.
jest.mock('expo-image-picker', () => {
  // What the next pick returns.
  let next = { canceled: true, assets: [] };
  // What the camera permission answer is.
  let cameraAllowed = true;
  // Hand back the pretend picker.
  return {
    // Tests use these to set the next pick and the permission answer.
    __next: (result) => {
      // Remember what the next pick returns.
      next = result;
    },
    __cameraAllowed: (allowed) => {
      // Remember the permission answer.
      cameraAllowed = allowed;
    },
    requestCameraPermissionsAsync: jest.fn(async () => ({ granted: cameraAllowed })),
    launchCameraAsync: jest.fn(async () => next),
    launchImageLibraryAsync: jest.fn(async () => next),
  };
});

// Expo's file helper needs the phone, so a pretend one is used. Like the real one it has a name, a type
// and bytes(), which is what Expo's network call needs to send it.
jest.mock('expo-file-system', () => {
  // A pretend file made from an address.
  class File {
    // Remember the address and work out the name from it.
    constructor(uri) {
      // Keep the address.
      this.uri = uri;
      // Work out the file name from the address.
      this.name = String(uri).split('/').pop();
      // Every pretend file is a JPEG picture.
      this.type = 'image/jpeg';
    }

    // The file's bytes (a few made-up ones).
    async bytes() {
      // Return the bytes.
      return new Uint8Array([255, 216, 255]);
    }
  }
  // Hand back the pretend module.
  return { File };
});

// Add extra checks such as expect(element).toBeOnTheScreen() and .toHaveProp(...).
expect.extend(require('@testing-library/react-native/matchers'));

// Every test starts with the same sample reports, a fresh PRETEND SERVER that the app's real client
// talks to, an empty secure-storage box, a logged-in test token, and a fresh list of places.
beforeEach(() => {
  // Reset the sample reports.
  require('../fakes/store').resetPreviewStore();
  // Empty the secure storage.
  require('expo-secure-store').__box.clear();
  // Load the client.
  const client = require('../../src/api/client');
  // Start a fresh pretend server.
  const server = require('../fakes/fakeServer').createFakeServer();
  // Reset the client to its starting state.
  client.resetClient();
  // Point the client at the pretend server.
  client.configure({ baseUrl: server.baseUrl, fetchImpl: server.fetch });
  // Pretend that someone is logged in.
  client.setToken('test-token');
  // Make the server available to the tests as a global.
  global.fakeServer = server;
  // Forget the remembered allowed values.
  require('../../src/hooks/useOptions').resetOptionsCache();
});
