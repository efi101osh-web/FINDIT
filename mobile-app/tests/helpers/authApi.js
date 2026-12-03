// A stand-in for the login API, so tests control exactly what "the server" says.
export const AMINA = { id: 'u1', fullName: 'Amina Yusuf', email: 'amina@example.com', role: 'user' };

// Build a pretend login API; a test may replace any part of it.
export const makeAuthApi = (overrides = {}) => ({
  // Pretend there is no saved login.
  restoreSession: jest.fn().mockResolvedValue(null),
  // Pretend that logging in works.
  login: jest.fn().mockResolvedValue({ user: AMINA, token: null }),
  // Pretend that signing up works.
  register: jest.fn().mockResolvedValue({ user: AMINA, token: null }),
  // Pretend that logging out works.
  logout: jest.fn().mockResolvedValue(undefined),
  // Apply the test's own changes last.
  ...overrides,
});

// A pretend login API with a saved login already in place.
export const signedInApi = (overrides = {}) => makeAuthApi({ restoreSession: jest.fn().mockResolvedValue({ user: AMINA, token: null }), ...overrides });
