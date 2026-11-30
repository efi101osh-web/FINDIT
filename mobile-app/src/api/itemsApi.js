import { get, patch, post } from './client';

// Lost and found reports (documentation/API_CONTRACT.md section 8). Each function returns what the
// screens use: the cards and paging for lists, or one report.

const id = (value) => encodeURIComponent(String(value));

/** Everyone's active reports. Query: q, reportType, category, colour, location, status, dateFrom, dateTo, sort, page, limit. */
export async function listItems(query = {}) {
  const { data, meta } = await get('/items', { query });
  return { items: data, meta };
}

/** My reports, closed ones included. Query: reportType, status, page, limit. */
export async function listMine(query = {}) {
  const { data, meta } = await get('/items/mine', { query });
  return { items: data, meta };
}

export async function getItem(itemId) {
  const { data } = await get(`/items/${id(itemId)}`);
  return data.item;
}

export async function createItem(body) {
  const { data } = await post('/items', body);
  return data.item;
}

/** Only the fields that changed. */
export async function updateItem(itemId, changes) {
  const { data } = await patch(`/items/${id(itemId)}`, changes);
  return data.item;
}

export async function closeItem(itemId, { reason } = {}) {
  const { data } = await patch(`/items/${id(itemId)}/close`, reason ? { reason } : {});
  return data.item;
}
