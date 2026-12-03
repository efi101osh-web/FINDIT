// Load the example data.
import { sampleItems, sampleOptions, sampleUserFor } from './fakes/sampleData';
// Load the backend comparison helpers.
import { describeWithBackend, fromBackend } from './helpers/backend';
// Load the zone-name helper.
import { zoneLabel } from '../src/utils/place';

// Tests that the example data is well formed.
describe('the preview data is well formed', () => {
  // Check that ids are unique and every report has a title.
  test('ids are unique and every report has a title', () => {
    expect(new Set(sampleItems.map((item) => item.id)).size).toBe(sampleItems.length);
    for (const item of sampleItems) expect(item.title.length).toBeGreaterThan(2);
  });

  // Check that dates are UTC midnight, like the server sends.
  test('dates are UTC midnight, like the server sends', () => {
    for (const item of sampleItems) expect(item.dateOccurred).toMatch(/T00:00:00\.000Z$/);
  });

  // Check that every report place can be turned into words.
  test('every report place can be turned into words', () => {
    for (const item of sampleItems) expect([item.generalLocation, zoneLabel(sampleOptions.campusLocations, item.generalLocation)]).not.toContain(null);
  });

  // Check that an example user is made from an email or a name.
  test('a preview user is made from an email or a name', () => {
    expect(sampleUserFor({ email: 'amina.yusuf@example.com' }).fullName).toBe('Amina Yusuf');
    expect(sampleUserFor({ fullName: 'Tunde Bello', email: 'T@x.com' })).toMatchObject({ fullName: 'Tunde Bello', email: 't@x.com', role: 'user' });
  });
});

// Tests that the example data has exactly the shape the real server sends (they need the backend code).
describeWithBackend('the preview data has exactly the shape the real server sends', () => {
  // Will hold the backend's lists.
  let constants;
  // Will hold the backend's output shapers.
  let serializers;
  // Will hold the backend's campus places.
  let campus;
  // Load them before the tests.
  beforeAll(() => {
    constants = fromBackend('src/config/constants.js');
    serializers = fromBackend('src/utils/serializers.js');
    campus = fromBackend('src/config/campusLocations.js');
  });

  // Check that a report card has the same fields as the backend produces.
  test('a report card has the same fields as the backend produces (no more, no fewer)', () => {
    const realCard = serializers.toItemCard(
      { _id: 'x', reportType: 'LOST', title: 't', category: 'KEYS', colour: 'RED', generalLocation: 'NOT_SURE', dateOccurred: new Date(), status: 'OPEN', reporterId: 'u', createdAt: new Date() },
      'viewer'
    );
    for (const item of sampleItems) expect(Object.keys(item).sort()).toEqual(Object.keys(realCard).sort());
  });

  // Check that every value is one the server could really send.
  test('every value is one the server could really send', () => {
    for (const item of sampleItems) {
      expect(constants.REPORT_TYPES).toContain(item.reportType);
      expect(constants.CATEGORIES).toContain(item.category);
      expect(constants.COLOURS).toContain(item.colour);
      expect(constants.ITEM_STATUS_LIST).toContain(item.status);
      expect(campus.ZONE_CODES).toContain(item.generalLocation);
      // and the place detail is one the server would accept for that zone
      expect(campus.checkLocation(item.generalLocation, item.locationDetail || undefined)).toEqual([]);
    }
  });

  // Check that the example place list is exactly the backend's list.
  test('the preview place list is EXACTLY the backend\'s list: same zones, names, hints and every hall and church', () => {
    expect(JSON.parse(JSON.stringify(sampleOptions.campusLocations))).toEqual(JSON.parse(JSON.stringify(campus.LOCATION_ZONES)));
  });

  // Check that the example lists match the backend's.
  test('the preview lists of categories, colours, statuses and times are the backend\'s', () => {
    expect(sampleOptions.categories).toEqual([...constants.CATEGORIES]);
    expect(sampleOptions.colours).toEqual([...constants.COLOURS]);
    expect(sampleOptions.timeBands).toEqual([...constants.TIME_BANDS]);
    expect(sampleOptions.itemStatuses).toEqual([...constants.ITEM_STATUS_LIST]);
    expect(sampleOptions.reportTypes).toEqual([...constants.REPORT_TYPES]);
    expect(sampleOptions.contactPreferences).toEqual([...constants.CONTACT_PREFERENCES]);
  });
});
