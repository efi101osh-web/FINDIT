// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// The input rules for reports. No database needed. Test IDs refer to documentation/TEST_PLAN.md.

// Load the report rules.
const { createItemSchema, updateItemSchema, closeItemSchema, idParams, listMineQuery } = require('../src/validators/itemValidators');
// Load the test report builders and the length of a day.
const { validLost, validFound, dateDaysAgo, DAY } = require('./helpers/items');

// A shortcut that checks a value against a rule.
const parse = (schema, value) => schema.safeParse(value);
// A helper that names the fields a refusal is about.
const fieldsOf = (result) => result.error.issues.flatMap((i) => (i.code === 'unrecognized_keys' ? i.keys : [i.path.join('.') || 'body']));
// A helper that checks a value is refused on the given field.
const refused = (schema, value, field) => {
  const result = parse(schema, value);
  expect([JSON.stringify(value).slice(0, 80), result.success]).toEqual([JSON.stringify(value).slice(0, 80), false]);
  if (field) expect(fieldsOf(result)).toContain(field);
};
// A helper that copies an object without one key.
const without = (obj, key) => {
  const copy = { ...obj };
  delete copy[key];
  return copy;
};

// Tests for valid new reports.
describe('createItemSchema: valid reports', () => {
  // Check that a valid lost report is accepted and cleaned.
  test('a valid LOST report is accepted and cleaned (spaces trimmed, the date becomes a real Date)', () => {
    const result = parse(createItemSchema, validLost({ title: '  Black headphones ' }));
    expect(result.success).toBe(true);
    expect(result.data.title).toBe('Black headphones');
    expect(result.data.dateOccurred).toBeInstanceOf(Date);
    expect(result.data.dateOccurred.toISOString()).toMatch(/T00:00:00\.000Z$/);
  });

  // Check that a valid found report is accepted.
  test('a valid FOUND report with the found-only fields is accepted', () => {
    expect(parse(createItemSchema, validFound()).success).toBe(true);
  });

  // Check that the optional fields can be left out.
  test('the optional fields can be left out', () => {
    const minimal = {
      reportType: 'LOST', title: 'Blue backpack', category: 'BAGS', description: 'Navy backpack with two front pockets.',
      colour: 'BLUE', generalLocation: 'NOT_SURE', dateOccurred: dateDaysAgo(2),
    };
    expect(parse(createItemSchema, minimal).success).toBe(true);
  });

  // Check that descriptions may contain line breaks.
  test('descriptions may contain line breaks', () => {
    expect(parse(createItemSchema, validLost({ description: 'Line one of the description.\nLine two here.' })).success).toBe(true);
  });
});

// Tests for required fields and allowed values.
describe('createItemSchema: required fields and allowed values', () => {
  // Check that each required field is required.
  test.each(['reportType', 'title', 'category', 'description', 'colour', 'generalLocation', 'dateOccurred'])('T-ITM-03: %s is required', (field) => {
    refused(createItemSchema, without(validLost(), field), field);
  });

  // Check each bad value in the list below is refused.
  test.each([
    ['reportType', 'MISSING'],
    ['category', 'FOOD'],
    ['colour', 'TURQUOISE'],
    ['generalLocation', 'MARS'],
    ['approximateTime', 'LUNCHTIME'],
  ])('T-ITM-03: refuses an unknown %s', (field, value) => {
    refused(createItemSchema, validLost({ [field]: value }), field);
  });

  // Check each bad value in the list below is refused.
  test.each([
    ['title', 'ab'], ['title', 'x'.repeat(81)], ['title', 'Bad\u0000name'],
    ['description', 'too short'], ['description', 'x'.repeat(1001)], ['description', 'Has a\u0007bell character in it'],
    ['brand', 'x'.repeat(41)], ['brand', ''], ['privateDetails', 'x'.repeat(1001)], ['privateStorageLocation', 'x'.repeat(201)],
  ])('refuses %s = %j', (field, value) => {
    refused(createItemSchema, validFound({ [field]: value }), field);
  });

  // Check that objects, arrays and numbers where text is expected are refused.
  test('T-SRC-06: refuses objects, arrays and numbers where text is expected (injection attempts)', () => {
    for (const field of ['title', 'description', 'category', 'colour', 'generalLocation', 'dateOccurred', 'brand']) {
      refused(createItemSchema, validLost({ [field]: { $ne: null } }), field);
      refused(createItemSchema, validLost({ [field]: ['a'] }), field);
      refused(createItemSchema, validLost({ [field]: 12345 }), field);
    }
  });
});

// Tests for the date rules.
describe('createItemSchema: the date', () => {
  // A helper that builds a lost report with a chosen date.
  const withDate = (dateOccurred) => validLost({ dateOccurred });
  // A helper that gives the date n days from today.
  const dayOffset = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);

  // Check that today and yesterday are fine.
  test('T-ITM-04: today and yesterday are fine', () => {
    expect(parse(createItemSchema, withDate(dateDaysAgo(0))).success).toBe(true);
    expect(parse(createItemSchema, withDate(dateDaysAgo(1))).success).toBe(true);
  });

  // Check that tomorrow is allowed for time zones but later is the future.
  test('T-ITM-04: tomorrow is allowed (a phone in Nigeria can be a day ahead of the server clock), but later is the future', () => {
    expect(parse(createItemSchema, withDate(dayOffset(1))).success).toBe(true);
    refused(createItemSchema, withDate(dayOffset(3)), 'dateOccurred');
    refused(createItemSchema, withDate(dayOffset(400)), 'dateOccurred');
  });

  // Check that a date more than a year ago is refused.
  test('a date more than a year ago is refused; just under a year is fine', () => {
    refused(createItemSchema, withDate(dateDaysAgo(366)), 'dateOccurred');
    refused(createItemSchema, withDate('1999-01-01'), 'dateOccurred');
    expect(parse(createItemSchema, withDate(dateDaysAgo(364))).success).toBe(true);
  });

  // Check that badly formatted or impossible dates are refused.
  test.each(['14/11/2026', '2026-1-5', '2026-11-14T10:00:00Z', 'yesterday', '', '20261114', '2026-13-01', '2026-02-30', '2026-00-10'])(
    'refuses the date %j (wrong format or not a real date)',
    (value) => {
      refused(createItemSchema, withDate(value), 'dateOccurred');
    }
  );
});

// Tests for the zone and the place detail.
describe('createItemSchema: where it was (zone + detail)', () => {
  // Check that a listed hall is accepted and an unlisted one is refused.
  test('a hall from the list is accepted; an unlisted one, or none, is refused on locationDetail', () => {
    expect(parse(createItemSchema, validLost({ generalLocation: 'FEMALE_HALLS', locationDetail: 'Queen Esther' })).success).toBe(true);
    refused(createItemSchema, validLost({ generalLocation: 'FEMALE_HALLS', locationDetail: 'Winslow' }), 'locationDetail');
    refused(createItemSchema, without(validLost({ generalLocation: 'FEMALE_HALLS' }), 'locationDetail'), 'locationDetail');
  });

  // Check that the library and classrooms need a short description.
  test('library and classrooms need a short description', () => {
    expect(parse(createItemSchema, validLost({ generalLocation: 'CLASSROOM', locationDetail: 'BBS Class 102' })).success).toBe(true);
    refused(createItemSchema, without(validLost({ generalLocation: 'LIBRARY' }), 'locationDetail'), 'locationDetail');
    refused(createItemSchema, validLost({ generalLocation: 'LIBRARY', locationDetail: 'ab' }), 'locationDetail');
  });

  // Check that other zones accept no detail.
  test('other zones accept no detail at all', () => {
    for (const zone of ['CAFETERIA', 'SPORTS', 'GATES', 'OFF_CAMPUS', 'NOT_SURE']) {
      expect([zone, parse(createItemSchema, without(validLost({ generalLocation: zone }), 'locationDetail')).success]).toEqual([zone, true]);
    }
  });

  // Check that "Not sure which" is valid in every list.
  test('"Not sure which" is a valid choice in every list', () => {
    for (const zone of ['MALE_HALLS', 'FEMALE_HALLS', 'CHURCH', 'AUDITORIUM']) {
      expect(parse(createItemSchema, validLost({ generalLocation: zone, locationDetail: 'Not sure which' })).success).toBe(true);
    }
  });
});

// Tests for found-only and forbidden fields.
describe('createItemSchema: found-only fields and forbidden fields', () => {
  // Check that found-only fields are refused on a lost report.
  test('T-ITM-05: handedToOffice and privateStorageLocation are refused on a LOST report', () => {
    refused(createItemSchema, validLost({ handedToOffice: true }), 'handedToOffice');
    refused(createItemSchema, validLost({ privateStorageLocation: 'Somewhere' }), 'privateStorageLocation');
    refused(createItemSchema, validLost({ handedToOffice: false }), 'handedToOffice');
  });

  // Check that handedToOffice must be a real true or false.
  test('handedToOffice must be a real true/false, not text', () => {
    refused(createItemSchema, validFound({ handedToOffice: 'true' }), 'handedToOffice');
    refused(createItemSchema, validFound({ handedToOffice: 1 }), 'handedToOffice');
  });

  // Check that fields the client must not control are refused.
  test.each(['status', 'reporterId', 'images', '_id', 'id', 'createdAt', 'updatedAt', 'isMine', 'closedAt', 'closeReason', 'role'])(
    'T-ITM-10: the field %s is not accepted on a new report',
    (field) => {
      refused(createItemSchema, validLost({ [field]: 'anything' }), field);
    }
  );
});

// Tests for the edit rules.
describe('updateItemSchema', () => {
  // Check that any one editable field is accepted, and null clears optional ones.
  test('accepts any single editable field, and null to clear the optional ones', () => {
    expect(parse(updateItemSchema, { title: 'New title here' }).success).toBe(true);
    expect(parse(updateItemSchema, { colour: 'RED' }).success).toBe(true);
    expect(parse(updateItemSchema, { dateOccurred: dateDaysAgo(2) }).success).toBe(true);
    for (const field of ['brand', 'privateDetails', 'locationDetail', 'privateStorageLocation']) {
      expect([field, parse(updateItemSchema, { [field]: null }).success]).toEqual([field, true]);
    }
  });

  // Check that a required field cannot be cleared.
  test('refuses clearing a field that is required', () => {
    for (const field of ['title', 'category', 'description', 'colour', 'generalLocation', 'dateOccurred', 'approximateTime']) {
      refused(updateItemSchema, { [field]: null }, field);
    }
  });

  // Check that protected fields are refused.
  test('T-ITM-10: reportType, status, reporterId and anything else not listed are refused', () => {
    for (const field of ['reportType', 'status', 'reporterId', 'images', 'id', '_id', 'createdAt', 'isMine']) {
      refused(updateItemSchema, { title: 'A valid new title', [field]: 'LOST' }, field);
    }
  });

  // Check that an empty edit is refused.
  test('an empty update is refused, and a forbidden field is reported only as that', () => {
    const empty = parse(updateItemSchema, {});
    expect(empty.success).toBe(false);
    expect(empty.error.issues[0].message).toBe('Send at least one field to change.');
    const forbidden = parse(updateItemSchema, { status: 'RETURNED' });
    expect(forbidden.error.issues.map((i) => i.code)).toEqual(['unrecognized_keys']);
  });
});

// Tests for the close, id and my-reports rules.
describe('closeItemSchema, idParams, listMineQuery', () => {
  // Check that the close reason is optional, short, and nothing else is accepted.
  test('close: the reason is optional, at most 200 characters, and nothing else is accepted', () => {
    expect(parse(closeItemSchema, {}).success).toBe(true);
    expect(parse(closeItemSchema, { reason: 'Found it in my bag.' }).success).toBe(true);
    refused(closeItemSchema, { reason: 'x'.repeat(201) }, 'reason');
    refused(closeItemSchema, { reason: '' }, 'reason');
    refused(closeItemSchema, { status: 'OPEN' }, 'status');
  });

  // Check that an id must be exactly 24 hexadecimal characters.
  test('the id must be exactly 24 hexadecimal characters', () => {
    expect(parse(idParams, { id: '665f2a7e9b1d4a0012ab3501' }).success).toBe(true);
    for (const id of ['mine', 'abc', '665f2a7e9b1d4a0012ab350', '665f2a7e9b1d4a0012ab35011', '665f2a7e9b1d4a0012ab350z', '', ['665f2a7e9b1d4a0012ab3501'], { $ne: 1 }]) {
      refused(idParams, { id }, 'id');
    }
  });

  // Check that the my-reports query has sensible defaults and limits.
  test('my reports query: sensible defaults, strings become numbers, and limits are enforced', () => {
    expect(parse(listMineQuery, {}).data).toEqual({ page: 1, limit: 20 });
    expect(parse(listMineQuery, { page: '3', limit: '50', reportType: 'LOST', status: 'OPEN' }).data).toEqual({ page: 3, limit: 50, reportType: 'LOST', status: 'OPEN' });
  });

  // Check that bad limits, unknown filters and injection are refused.
  test('T-SRC-04: limit above 50, zero or negative values, non-numbers, unknown filters and injection are all refused', () => {
    for (const query of [
      { limit: '51' }, { limit: '500' }, { limit: '0' }, { limit: '-1' }, { limit: 'many' }, { limit: '2.5' }, { page: '0' }, { page: 'x' },
      { page: ['1', '2'] }, { reportType: 'NEITHER' }, { status: 'DONE' }, { status: { $ne: 'OPEN' } }, { sort: 'newest' }, { q: 'x' },
    ]) {
      refused(listMineQuery, query);
    }
  });
});
