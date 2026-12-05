// Load the names and the category pictures.
import { CATEGORY_ICONS, CATEGORY_LABELS, CLAIM_STATUS_LABELS, COLOUR_LABELS, REPORT_TYPE_LABELS, STATUS_LABELS, labelFor } from '../src/utils/labels';
// Load the tab pictures.
import { TAB_ICONS } from '../src/navigation/MainTabs';
// Load the place-wording helpers.
import { zoneLabel, placeText, placeZoneLine } from '../src/utils/place';
// Load the helpers that compare with the real backend.
import { describeWithBackend, fromBackend } from './helpers/backend';

// Load the list of real Ionicons names.
const IONICONS = require('@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json');

// Tests that every code the backend can send has a readable label (they need the backend code).
describeWithBackend('every code the backend can send has a readable label', () => {
  // Will hold the backend's lists.
  let constants;
  // Load them before the tests.
  beforeAll(() => {
    constants = fromBackend('src/config/constants.js');
  });

  // Check the categories, colours, report types and statuses.
  test('categories, colours, report types and statuses', () => {
    expect(Object.keys(CATEGORY_LABELS).sort()).toEqual([...constants.CATEGORIES].sort());
    expect(Object.keys(COLOUR_LABELS).sort()).toEqual([...constants.COLOURS].sort());
    expect(Object.keys(REPORT_TYPE_LABELS).sort()).toEqual([...constants.REPORT_TYPES].sort());
    expect(Object.keys(STATUS_LABELS).sort()).toEqual([...constants.ITEM_STATUS_LIST].sort());
  });

  // Check that every claim status the server knows has a name.
  test('claim statuses', () => {
    expect(Object.keys(CLAIM_STATUS_LABELS).sort()).toEqual([...constants.CLAIM_STATUS_LIST].sort());
  });

  // Check that every category has a picture that is a real Ionicons name.
  test('every category has an icon, and every icon is a real Ionicons name', () => {
    expect(Object.keys(CATEGORY_ICONS).sort()).toEqual([...constants.CATEGORIES].sort());
    for (const [category, icon] of Object.entries(CATEGORY_ICONS)) expect([category, icon in IONICONS]).toEqual([category, true]);
  });
});

// Check that every tab picture is a real Ionicons name.
test('every tab icon is a real Ionicons name', () => {
  for (const [tab, icons] of Object.entries(TAB_ICONS)) for (const icon of icons) expect([tab, icon, icon in IONICONS]).toEqual([tab, icon, true]);
});

// Check that no label is empty or just a code.
test('no label is empty or just a code', () => {
  for (const map of [CATEGORY_LABELS, COLOUR_LABELS, STATUS_LABELS, REPORT_TYPE_LABELS, CLAIM_STATUS_LABELS]) {
    for (const [code, label] of Object.entries(map)) {
      expect(label.length).toBeGreaterThan(2);
      expect(label).not.toBe(code);
      expect(label).not.toMatch(/_/);
    }
  }
});

// Tests for labelFor.
describe('labelFor', () => {
  // Check that it uses the map and tidies an unknown code.
  test('uses the map, and tidies an unknown code instead of showing it raw', () => {
    expect(labelFor(CATEGORY_LABELS, 'KEYS')).toBe('Keys');
    expect(labelFor(CATEGORY_LABELS, 'NEW_THING')).toBe('New thing');
    expect(labelFor(CATEGORY_LABELS, undefined)).toBe('');
  });
});

// Tests for the place words.
describe('places', () => {
  // An example zone list.
  const zones = [
    { code: 'MALE_HALLS', label: 'Halls of residence (male)' },
    { code: 'NOT_SURE', label: 'Not sure, or somewhere else' },
  ];
  // Check that the zone name comes from the server list.
  test('the zone name comes from the server list', () => {
    expect(zoneLabel(zones, 'MALE_HALLS')).toBe('Halls of residence (male)');
    expect(zoneLabel(zones, 'MARS')).toBeNull();
    expect(zoneLabel(undefined, 'MALE_HALLS')).toBeNull();
  });
  // Check that a specific detail is shown first, with the zone as a second line.
  test('a specific detail is shown first, with the zone as a second line', () => {
    expect(placeText(zones, 'MALE_HALLS', 'Winslow')).toBe('Winslow');
    expect(placeZoneLine(zones, 'MALE_HALLS', 'Winslow')).toBe('Halls of residence (male)');
  });
  // Check that "Not sure which" and no detail fall back to the zone name.
  test('"Not sure which" and no detail fall back to the zone name', () => {
    expect(placeText(zones, 'MALE_HALLS', 'Not sure which')).toBe('Halls of residence (male)');
    expect(placeText(zones, 'NOT_SURE', null)).toBe('Not sure, or somewhere else');
    expect(placeZoneLine(zones, 'MALE_HALLS', null)).toBeNull();
  });
  // Check that an unknown zone still reads sensibly.
  test('an unknown zone still reads sensibly', () => {
    expect(placeText([], 'MALE_HALLS', null)).toBe('Somewhere on campus');
    expect(placeText([], 'MALE_HALLS', 'Winslow')).toBe('Winslow');
  });
});

// Tests that every picture the app uses is real.
describe('every icon the app uses is a real icon (a typo would show as an empty square)', () => {
  // Load the file tools.
  const fs = require('fs');
  // Load the path tools.
  const path = require('path');
  // A helper that lists every file in a folder.
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(path.join(dir, entry.name)) : entry.name.endsWith('.js') ? [path.join(dir, entry.name)] : []));
  const used = new Map(); // icon name -> a file that uses it
  for (const file of walk(path.join(__dirname, '..', 'src'))) {
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      const names = [];
      for (const match of line.matchAll(/\bicon[:=]\s*['"]([a-z0-9-]+)['"]/g)) names.push(match[1]);
      if (/<Ionicons/.test(line)) for (const match of line.matchAll(/['"]([a-z][a-z0-9]*(?:-[a-z0-9]+)*)['"]/g)) names.push(match[1]);
      for (const name of names) used.set(name, path.basename(file));
    }
  }
  // Check that a sensible number of pictures was found.
  test('found a sensible number of icons to check', () => {
    expect(used.size).toBeGreaterThan(15);
  });
  // Check that all of them exist.
  test('all of them exist', () => {
    for (const [name, file] of used) expect([name, file, name in IONICONS]).toEqual([name, file, true]);
  });
});
