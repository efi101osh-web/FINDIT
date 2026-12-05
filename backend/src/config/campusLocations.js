// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// WHERE on campus a report is about. THIS IS THE ONLY FILE TO EDIT to change the places.
//
// How it works: a person first picks a ZONE (a general kind of place). Depending on the zone,
// the app then asks for a little more detail, in one of three ways:
//   LIST           pick one name from a fixed list (which hall, which church)
//   REQUIRED_TEXT  type a short description (which library, which class number)
//   OPTIONAL_TEXT  a short description if they want to give one
//
// The zone is used for matching lost and found reports (the detail adds to it when it is a
// list entry). It is only a HINT about where an item was last seen or found: items get moved,
// so every zone allows "Not sure", and a mismatch never rules a match out.
//
// The place names below come from the campus (Babcock University). Names of people and
// numbers such as room capacities are deliberately not stored.

// The extra choice that every list ends with.
const NOT_SURE_WHICH = 'Not sure which';
// The longest place detail allowed, in characters.
const MAX_DETAIL_LENGTH = 80;

// Adds the "Not sure which" choice to the end of a list of names.
const list = (names) => Object.freeze([...names, NOT_SURE_WHICH]);

// Every campus zone, in the order the app shows them.
const LOCATION_ZONES = Object.freeze([
  // Library: the person types which library and floor.
  {
    code: 'LIBRARY',
    label: 'Library',
    detail: { mode: 'REQUIRED_TEXT', hint: 'Which library, and which floor or section?' },
  },
  // Classrooms and lecture buildings: the person types the building and room.
  {
    code: 'CLASSROOM',
    label: 'Lecture buildings and classrooms',
    detail: { mode: 'REQUIRED_TEXT', hint: 'Which building and class number? For example: BBS Class 102' },
  },
  // Auditoriums, lecture theatres and halls: the person picks one from a list.
  {
    code: 'AUDITORIUM',
    label: 'Auditoriums, lecture theatres and halls',
    detail: {
      mode: 'LIST',
      hint: 'Which one?',
      // The places to pick from, ending with "Not sure which".
      options: list([
        'Amphitheatre',
        'Ameyoh Auditorium',
        'BBS Auditorium A',
        'BBS Auditorium B',
        'BBS Auditorium C',
        'Bethel Hall Auditorium',
        'Chiemela Ikonne LTA',
        'Crystal Hall Auditorium',
        'Diamond Hall',
        'FAD Hall Auditorium',
        'Law Activity Hall (Iperu campus)',
        'Nelson Mandela Auditorium',
        'Ogden Hall Auditorium',
        'Platinum Hall Auditorium',
        'Queen Esther Auditorium',
        'Samuel Akande Auditorium',
        'Sapphire Activity Hall',
        'Silvanus Chioma LTA',
        'White Hall Auditorium',
        'Youth Center',
      ]),
    },
  },
  // Halls of residence (male): the person picks one hall.
  {
    code: 'MALE_HALLS',
    label: 'Halls of residence (male)',
    detail: {
      mode: 'LIST',
      hint: 'Which hall?',
      // The halls to pick from.
      options: list([
        'Bethel Splendor',
        'Emerald Hall',
        'Gamaliel Classic Hall (Iperu campus)',
        'Gamaliel Hall',
        'Gideon Troopers',
        'Neal Wilson',
        'Nelson Mandela',
        'Samuel Akande',
        'Topaz Hall',
        'Welch',
        'Winslow',
      ]),
    },
  },
  // Halls of residence (female): the person picks one hall.
  {
    code: 'FEMALE_HALLS',
    label: 'Halls of residence (female)',
    detail: {
      mode: 'LIST',
      hint: 'Which hall?',
      // The halls to pick from.
      options: list([
        'Ameyo Adadevoh',
        'Crystal',
        'Felicia Adebisi Dada',
        'Havilah Gold',
        'Iperu Female Hall',
        'Justice Deborah',
        'Nyberg',
        'Ogden',
        'Platinum',
        'Queen Esther',
        'White',
      ]),
    },
  },
  // Churches and chapels: the person picks one.
  {
    code: 'CHURCH',
    label: 'Church or chapel',
    detail: {
      mode: 'LIST',
      hint: 'Which church or chapel?',
      // The churches and chapels to pick from.
      options: list([
        'Bethel Chapel',
        'Beula Chapel',
        'Canaan Land Chapel',
        'Christ Our Foundation Church',
        'Christ Our Shepherd Chapel',
        'Covenant Chapel',
        'Dominion Chapel',
        'Ebenezer Chapel',
        'Glory Land Chapel',
        'Grace Chapel',
        'Heir of the Kingdom Chapel',
        'Heritage Church',
        'Light House Chapel',
        'Living Springs',
        'Maranatha Chapel',
        'Millennium Chapel',
        'Mount Zion',
        'New Creation Chapel',
        'New Life Chapel',
        'Pioneer Church',
        'Praise Chapel',
        'Prince Emmanuel Chapel',
        'Redemption Chapel',
        'Shekainah Glory',
        'Siloam Valley Church',
        'Solid Rock Chapel',
        'Testimony Chapel',
        'Victory Land Chapel',
        'Youth Church',
      ]),
    },
  },
  // Cafeteria and food areas: a description is optional.
  { code: 'CAFETERIA', label: 'Cafeteria and food areas', detail: { mode: 'OPTIONAL_TEXT', hint: 'Which cafeteria? For example: Old Cafeteria' } },
  // Sports facilities, field and gym: a description is optional.
  { code: 'SPORTS', label: 'Sports facilities, field and gym', detail: { mode: 'OPTIONAL_TEXT', hint: 'Which facility?' } },
  // Hospital or health centre: a description is optional.
  { code: 'HOSPITAL', label: 'Hospital or health centre', detail: { mode: 'OPTIONAL_TEXT', hint: 'Which part? For example: BUTH 600 Seater' } },
  // Administration buildings and offices: a description is optional.
  { code: 'ADMIN', label: 'Administration buildings and offices', detail: { mode: 'OPTIONAL_TEXT', hint: 'Which office or building?' } },
  // Shops, bookshop and market area: a description is optional.
  { code: 'SHOPS', label: 'Shops, bookshop and market area', detail: { mode: 'OPTIONAL_TEXT', hint: 'Which shop or area?' } },
  // Gates, roads and parking: a description is optional.
  { code: 'GATES', label: 'Gates, roads and parking', detail: { mode: 'OPTIONAL_TEXT', hint: 'Which gate, road or car park?' } },
  // Other places on the Iperu-Remo campus: a description is optional.
  { code: 'IPERU', label: 'Iperu-Remo campus (other places)', detail: { mode: 'OPTIONAL_TEXT', hint: 'Which place?' } },
  // Off campus: a description is optional.
  { code: 'OFF_CAMPUS', label: 'Off campus', detail: { mode: 'OPTIONAL_TEXT', hint: 'Which area or street?' } },
  // Not sure, or somewhere else: a description is optional.
  { code: 'NOT_SURE', label: 'Not sure, or somewhere else', detail: { mode: 'OPTIONAL_TEXT', hint: 'Anything that might help (optional)' } },
]);

// Just the zone codes, as a list.
const ZONE_CODES = Object.freeze(LOCATION_ZONES.map((zone) => zone.code));
// A lookup from a zone's code to the zone itself.
const zonesByCode = new Map(LOCATION_ZONES.map((zone) => [zone.code, zone]));

// Finds a zone by its code (nothing if the code is unknown).
function getZone(code) {
  // Look it up in the table.
  return zonesByCode.get(code);
}

/**
 * Checks a zone and its detail together. Returns a list of problems, each { field, message }
 * (empty when everything is fine). `detail` may be undefined, null or a string.
 */
function checkLocation(zoneCode, detail) {
  // Find the zone the report names.
  const zone = getZone(zoneCode);
  // The zone code is not one we know.
  if (!zone) {
    // Ask for one of the valid codes.
    return [{ field: 'generalLocation', message: `Choose one of: ${ZONE_CODES.join(', ')}.` }];
  }

  // Trim the detail if it is text.
  const value = typeof detail === 'string' ? detail.trim() : detail;
  // True when no detail was given.
  const missing = value === undefined || value === null || value === '';
  // How this zone asks for detail: a list, required text or optional text.
  const { mode, options } = zone.detail;

  // This zone needs a pick from a fixed list.
  if (mode === 'LIST') {
    // A pick is required.
    if (missing) return [{ field: 'locationDetail', message: `Choose which one (${zone.detail.hint})` }];
    // It must be one of the listed names.
    if (!options.includes(value)) {
      // Ask for one of the listed places.
      return [{ field: 'locationDetail', message: `Choose one of the listed places for "${zone.label}".` }];
    }
    // A valid pick: no problems.
    return [];
  }

  // No detail was given.
  if (missing) {
    // Required text must be filled in; optional text may be left out.
    return mode === 'REQUIRED_TEXT'
      ? [{ field: 'locationDetail', message: `Please add a short description. ${zone.detail.hint}` }]
      : [];
  }
  // The detail must be text.
  if (typeof value !== 'string') return [{ field: 'locationDetail', message: 'Location detail must be text.' }];
  // It is too short.
  if (value.length < 3) return [{ field: 'locationDetail', message: 'Location detail must be at least 3 characters.' }];
  // It is too long.
  if (value.length > MAX_DETAIL_LENGTH) {
    // Say what is wrong.
    return [{ field: 'locationDetail', message: `Location detail must be at most ${MAX_DETAIL_LENGTH} characters.` }];
  }
  // Hidden control characters are not allowed.
  if (/[\u0000-\u001F\u007F]/.test(value)) {
    // Say what is wrong.
    return [{ field: 'locationDetail', message: 'Location detail contains characters that are not allowed.' }];
  }
  // No problems found.
  return [];
}

// Make these available to other files.
module.exports = { LOCATION_ZONES, ZONE_CODES, NOT_SURE_WHICH, MAX_DETAIL_LENGTH, getZone, checkLocation };
