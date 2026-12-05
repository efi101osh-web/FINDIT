// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// The exact shape each report endpoint accepts. Every schema is "strict": any field that is
// not listed is REFUSED. That is how a client can never send `status`, `reporterId` or
// `reportType` (on an edit) and have them obeyed.

// Load Zod, the library that checks the shape of data.
const { z } = require('zod');
// Load the allowed values for report fields.
const { REPORT_TYPES, CATEGORIES, COLOURS, TIME_BANDS, ITEM_STATUS_LIST, BROWSABLE_ITEM_STATUSES, MAX_IMAGES_PER_ITEM } = require('../config/constants');
// Load the campus zone codes and the place checker.
const { ZONE_CODES, checkLocation } = require('../config/campusLocations');

// Builds a rule: the value must be one of the listed choices.
const oneOf = (values, label) => z.enum(values, { error: `${label} must be one of: ${values.join(', ')}.` });

// True when the text has no hidden control characters.
const noControlChars = (value) => !/[\u0000-\u001F\u007F]/.test(value);
// Descriptions may contain line breaks and tabs, but no other control characters.
const noControlCharsExceptNewlines = (value) => !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value);

// Builds a rule for text: trimmed, the right length and no hidden characters.
const text = (label, min, max, { newlines = false } = {}) =>
  // Build the rule with Zod.
  z
    // It must be text.
    .string({ error: `${label} must be text.` })
    // Remove surrounding spaces.
    .trim()
    // At least the minimum length.
    .min(min, `${label} must be at least ${min} characters.`)
    // At most the maximum length.
    .max(max, `${label} must be at most ${max} characters.`)
    // No hidden control characters (line breaks only where allowed).
    .refine(newlines ? noControlCharsExceptNewlines : noControlChars, `${label} contains characters that are not allowed.`);

// ---- the date the item was lost or found -----------------------------------------------------
// Only the DATE matters (the time of day is a separate "morning / afternoon..." choice), so the
// format is YYYY-MM-DD. Two sanity rules: not in the future, and not more than a year ago.
// "Not in the future" allows one day of slack, because a phone in Nigeria can already be on
// tomorrow's date while the server's clock (UTC) is still on today's.
const DAY_MS = 24 * 60 * 60 * 1000;

// True when the text is a date that really exists (no 31 February).
const isRealCalendarDate = (value) => {
  // Read the text as a date at midnight UTC.
  const parsed = new Date(`${value}T00:00:00.000Z`);
  // It must be a valid date that turns back into the same text.
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

// The rules for the date a report is about.
const dateOccurred = z
  // It must be text.
  .string({ error: 'Date must be text in the form YYYY-MM-DD.' })
  // Remove surrounding spaces.
  .trim()
  // It must look like YYYY-MM-DD.
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the date format YYYY-MM-DD, for example 2026-11-14.')
  // It must be a real calendar date.
  .refine(isRealCalendarDate, 'That date does not exist.')
  // It cannot be in the future (one day of slack).
  .refine((value) => new Date(`${value}T00:00:00.000Z`).getTime() <= Date.now() + DAY_MS, 'The date cannot be in the future.')
  // It cannot be more than a year ago.
  .refine((value) => new Date(`${value}T00:00:00.000Z`).getTime() >= Date.now() - 365 * DAY_MS, 'The date cannot be more than a year ago.')
  // Turn it into a real date.
  .transform((value) => new Date(`${value}T00:00:00.000Z`));

// ---- fields ---------------------------------------------------------------------------------
// Lost or found.
const reportType = oneOf(REPORT_TYPES, 'Report type');
// The item name: 3 to 80 characters.
const title = text('Item name', 3, 80);
// The kind of item.
const category = oneOf(CATEGORIES, 'Category');
// The description: 10 to 1000 characters, line breaks allowed.
const description = text('Description', 10, 1000, { newlines: true });
// The main colour.
const colour = oneOf(COLOURS, 'Colour');
// The brand: 1 to 40 characters.
const brand = text('Brand', 1, 40);
// Private details: 1 to 1000 characters.
const privateDetails = text('Private details', 1, 1000, { newlines: true });
// The campus zone.
const generalLocation = oneOf(ZONE_CODES, 'Location');
// The place inside the zone: up to 80 characters.
const locationDetail = z.string({ error: 'Location detail must be text.' }).max(80, 'Location detail must be at most 80 characters.');
// The rough time of day.
const approximateTime = oneOf(TIME_BANDS, 'Time of day');
// Whether a found item was handed to an office.
const handedToOffice = z.boolean({ error: 'handedToOffice must be true or false.' });
// Where a found item is stored: 1 to 200 characters.
// The photos on a report: up to three { url, publicId } pairs. Whether they are really OUR photos is checked by the image service.
const images = z
  .array(
    z.strictObject({
      url: z.url({ protocol: /^https$/, error: 'Photo address must be a secure web address.' }).max(500, 'Photo address is too long.'),
      publicId: z.string({ error: 'Photo id must be text.' }).min(1).max(200, 'Photo id is too long.'),
    }),
    { error: 'Photos must be a list.' }
  )
  .max(MAX_IMAGES_PER_ITEM, `A report can have at most ${MAX_IMAGES_PER_ITEM} photos.`);
// Where a found item is kept (private, 1 to 200 characters).
const privateStorageLocation = text('Storage location', 1, 200);

// Adds the location rules (which depend on the chosen zone) as problems on the right field.
function addLocationProblems(zoneCode, detail, ctx) {
  // Ask the place checker what is wrong with this zone and place.
  for (const problem of checkLocation(zoneCode, detail)) {
    // Report each problem on the field it belongs to.
    ctx.addIssue({ code: 'custom', path: [problem.field], message: problem.message });
  }
}

// What a new report must contain; extra fields are refused.
const createItemSchema = z
  // Only these fields are accepted.
  .strictObject({
    // Required: lost or found.
    reportType,
    // Required: the item name.
    title,
    // Required: the kind of item.
    category,
    // Required: the description.
    description,
    // Required: the main colour.
    colour,
    // Optional: the brand.
    brand: brand.optional(),
    // Required: the campus zone.
    generalLocation,
    // Optional here; the zone decides whether it is needed.
    locationDetail: locationDetail.optional(),
    // Required: the day it happened.
    dateOccurred,
    // Optional: the rough time of day.
    approximateTime: approximateTime.optional(),
    // Optional: private details.
    privateDetails: privateDetails.optional(),
    // Optional: whether it was handed to an office (found reports only).
    handedToOffice: handedToOffice.optional(),
    // Optional: where it is stored (found reports only).
    privateStorageLocation: privateStorageLocation.optional(),
    // Optional: up to three photos that were uploaded first.
    images: images.optional(),
  })
  // Extra checks that look at several fields together.
  .superRefine((value, ctx) => {
    // The place must suit the chosen zone.
    addLocationProblems(value.generalLocation, value.locationDetail, ctx);
    // Lost reports may not use found-only fields.
    if (value.reportType === 'LOST') {
      // Check each found-only field.
      for (const field of ['handedToOffice', 'privateStorageLocation']) {
        // It was sent on a lost report,
        if (value[field] !== undefined) {
          // so report it as a problem.
          ctx.addIssue({ code: 'custom', path: [field], message: 'Only found reports can have this.' });
        }
      }
    }
  });

// PATCH /items/:id: send only what changes. reportType, status and reporterId are NOT here.
// `null` clears an optional field. The location rules for the RESULTING place are checked in
// the service, because they depend on what the report currently says.
const updateItemSchema = z
  // Only these fields are accepted; send only what changes.
  .strictObject({
    // Optional: a new item name.
    title: title.optional(),
    // Optional: a new kind of item.
    category: category.optional(),
    // Optional: a new description.
    description: description.optional(),
    // Optional: a new colour.
    colour: colour.optional(),
    // Optional; null removes the brand.
    brand: brand.nullable().optional(),
    // Optional: a new campus zone.
    generalLocation: generalLocation.optional(),
    // Optional; null removes the place detail.
    locationDetail: locationDetail.nullable().optional(),
    // Optional: a new date.
    dateOccurred: dateOccurred.optional(),
    // Optional: a new rough time of day.
    approximateTime: approximateTime.optional(),
    // Optional; null removes the private details.
    privateDetails: privateDetails.nullable().optional(),
    // Optional: whether it was handed to an office.
    handedToOffice: handedToOffice.optional(),
    // Optional; null removes the storage location.
    privateStorageLocation: privateStorageLocation.nullable().optional(),
    // Optional: the full new list of photos. An empty list removes every photo.
    images: images.optional(),
  })
  // At least one field must be sent.
  .refine((value) => Object.keys(value).length > 0, {
    // The message shown when nothing was sent.
    error: 'Send at least one field to change.',
    // Only run this check when nothing else is wrong.
    when: (payload) => payload.issues.length === 0,
  });

// What closing a report may contain: an optional reason.
const closeItemSchema = z.strictObject({ reason: text('Reason', 1, 200).optional() });

// The id in the URL must look like a database id.
const idParams = z.strictObject({
  // It must be 24 hexadecimal characters.
  id: z.string({ error: 'The id must be text.' }).regex(/^[0-9a-fA-F]{24}$/, 'That is not a valid id.'),
});

// The options for listing my own reports.
const listMineQuery = z.strictObject({
  // Optional filter: lost or found.
  reportType: reportType.optional(),
  // Optional filter: a status.
  status: oneOf(ITEM_STATUS_LIST, 'Status').optional(),
  // Which page of results: a whole number from 1, default 1.
  page: z.coerce.number({ error: 'page must be a number.' }).int('page must be a whole number.').min(1, 'page starts at 1.').max(100000).default(1),
  // How many per page: 1 to 50, default 20.
  limit: z.coerce.number({ error: 'limit must be a number.' }).int('limit must be a whole number.').min(1, 'limit starts at 1.').max(50, 'limit can be at most 50.').default(20),
});

// ---- GET /items: browse and search everyone's (public) reports ---------------------------------
// The sort orders a caller may ask for.
const SORTS = Object.freeze(['newest', 'oldest', 'eventNewest', 'eventOldest']);

// A date used as a FILTER: any real calendar date (the "not in the future" rules are for new reports only).
const filterDate = (label) =>
  // Build the date rule with Zod.
  z
    // It must be text.
    .string({ error: `${label} must be text in the form YYYY-MM-DD.` })
    // Remove surrounding spaces.
    .trim()
    // abort: if the format is wrong, say so once and stop (no second "does not exist" message)
    .regex(/^\d{4}-\d{2}-\d{2}$/, { error: `${label}: use the date format YYYY-MM-DD, for example 2026-11-14.`, abort: true })
    // It must be a real calendar date.
    .refine(isRealCalendarDate, `${label}: that date does not exist.`)
    // Turn it into a real date.
    .transform((value) => new Date(`${value}T00:00:00.000Z`));

// The page number: a whole number from 1, default 1.
const page = z.coerce.number({ error: 'page must be a number.' }).int('page must be a whole number.').min(1, 'page starts at 1.').max(100000).default(1);
// The page size: 1 to 50, default 20.
const limit = z.coerce.number({ error: 'limit must be a number.' }).int('limit must be a whole number.').min(1, 'limit starts at 1.').max(50, 'limit can be at most 50.').default(20);

// The options for browsing and searching everyone's reports.
const listItemsQuery = z
  // Only these options are accepted.
  .strictObject({
    // Optional: search words, 2 to 60 characters.
    q: text('Search text', 2, 60).optional(),
    // Optional: only lost or only found.
    reportType: reportType.optional(),
    // Optional: only this kind of item.
    category: category.optional(),
    // Optional: only this colour.
    colour: colour.optional(),
    // Optional: only this campus zone.
    location: generalLocation.optional(),
    // CLOSED is deliberately not allowed: closed reports are never public.
    status: oneOf(BROWSABLE_ITEM_STATUSES, 'Status').optional(),
    // Optional: the earliest day.
    dateFrom: filterDate('dateFrom').optional(),
    // Optional: the latest day.
    dateTo: filterDate('dateTo').optional(),
    // How to order the results; newest first by default.
    sort: oneOf(SORTS, 'Sort').default('newest'),
    // Which page of results.
    page,
    // How many results per page.
    limit,
  })
  // The end date may not be before the start date.
  .refine((value) => !value.dateFrom || !value.dateTo || value.dateFrom <= value.dateTo, {
    // Point the problem at the end-date option.
    path: ['dateTo'],
    // The message shown when the dates are the wrong way round.
    error: 'dateTo must not be earlier than dateFrom.',
    // Only run this check when nothing else is wrong.
    when: (payload) => payload.issues.length === 0,
  });

// Make these available to other files. The small building blocks at the end are shared with the
// administrator validators, so both use exactly the same rules for text, paging and report type.
module.exports = { createItemSchema, updateItemSchema, closeItemSchema, idParams, listMineQuery, listItemsQuery, SORTS, oneOf, text, reportType, page, limit };
