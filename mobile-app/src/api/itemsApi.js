// Load the request helpers.
import { get, patch, post } from './client';

// Lost and found reports (documentation/API_CONTRACT.md section 8). Each function returns what the
// screens use: the cards and paging for lists, or one report.

// Make an id safe to put inside a web address.
const id = (value) => encodeURIComponent(String(value));

/** Everyone's active reports. Query: q, reportType, category, colour, location, status, dateFrom, dateTo, sort, page, limit. */
export async function listItems(query = {}) {
  // Ask the server for the list of reports.
  const { data, meta } = await get('/items', { query });
  // Return the cards and the paging details.
  return { items: data, meta };
}

/** My reports, closed ones included. Query: reportType, status, page, limit. */
export async function listMine(query = {}) {
  // Ask for the logged-in person's own reports.
  const { data, meta } = await get('/items/mine', { query });
  // Return the cards and the paging details.
  return { items: data, meta };
}

// Fetch one report by its id.
export async function getItem(itemId) {
  // Ask the server for it.
  const { data } = await get(`/items/${id(itemId)}`);
  // Return the report.
  return data.item;
}

// Send a new report to the server.
export async function createItem(body) {
  // Ask the server to create the report.
  const { data } = await post('/items', body);
  // Return the report the server saved.
  return data.item;
}

/** Only the fields that changed. */
export async function updateItem(itemId, changes) {
  // Send only the changed fields.
  const { data } = await patch(`/items/${id(itemId)}`, changes);
  // Return the updated report.
  return data.item;
}

// Close a report, optionally giving a reason.
export async function closeItem(itemId, { reason } = {}) {
  // Ask the server to close it.
  const { data } = await patch(`/items/${id(itemId)}/close`, reason ? { reason } : {});
  // Return the updated report.
  return data.item;
}
