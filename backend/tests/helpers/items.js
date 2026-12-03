// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Helpers for building report data in tests.

// Load the library that sends fake web requests to the app.
const request = require('supertest');

// The number of milliseconds in one day.
const DAY = 24 * 60 * 60 * 1000;
// A date text (year-month-day) for n days ago.
const dateDaysAgo = (n) => new Date(Date.now() - n * DAY).toISOString().slice(0, 10);

// Build a valid lost report; a test may override any field.
const validLost = (overrides = {}) => ({
  // A lost report.
  reportType: 'LOST',
  // The item name.
  title: 'Black wireless headphones',
  // The category.
  category: 'ELECTRONICS',
  // The description.
  description: 'Over-ear wireless headphones in a black case.',
  // The colour.
  colour: 'BLACK',
  // The zone.
  generalLocation: 'LIBRARY',
  // The place detail.
  locationDetail: 'Main library, second floor',
  // Yesterday.
  dateOccurred: dateDaysAgo(1),
  // The time of day.
  approximateTime: 'AFTERNOON',
  // Private details that only the owner sees.
  privateDetails: 'Scratch on the left earcup; blue sticker inside the case.',
  // Apply the test's own changes last.
  ...overrides,
});

// Build a valid found report; a test may override any field.
const validFound = (overrides = {}) => ({
  // A found report.
  reportType: 'FOUND',
  // The item name.
  title: 'Headphones in black case',
  // The category.
  category: 'ELECTRONICS',
  // The description.
  description: 'Over-ear headphones in a hard black case, found on a desk.',
  // The colour.
  colour: 'BLACK',
  // The zone.
  generalLocation: 'MALE_HALLS',
  // The place detail.
  locationDetail: 'Winslow',
  // Yesterday.
  dateOccurred: dateDaysAgo(1),
  // The time of day.
  approximateTime: 'EVENING',
  // Private details that only the owner sees.
  privateDetails: 'Blue sticker inside the lid.',
  // Already handed to an office.
  handedToOffice: true,
  // Where the item is kept.
  privateStorageLocation: 'Security Office, shelf B',
  // Apply the test's own changes last.
  ...overrides,
});

// Send a create-report request as a logged-in user.
const createItem = (app, token, body) => request(app).post('/api/v1/items').set('Authorization', `Bearer ${token}`).send(body);
// Send any request to the API, with a token when one is given.
const call = (app, method, path, token) => {
  // Start a request to the chosen path.
  const req = request(app)[method](`/api/v1${path}`);
  // Attach the token when there is one.
  return token ? req.set('Authorization', `Bearer ${token}`) : req;
};

// Share these helpers with the test files.
module.exports = { dateDaysAgo, validLost, validFound, createItem, call, DAY };
