// Every call the dashboard makes, one small function each. The screens use these instead of
// writing web addresses themselves.

// Load the function that sends requests.
import { request } from './client';

// Log in with an email and password. Replies with { user, token }.
export const login = (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }).then((r) => r.data);
// Who is logged in right now. Replies with { user }.
export const me = () => request('/auth/me').then((r) => r.data);
// The lists of allowed values (the campus places and so on). Public.
export const getOptions = () => request('/meta/options').then((r) => r.data);
// The headline numbers and the newest reports.
export const getOverview = () => request('/admin/overview').then((r) => r.data);
// One page of every report. Replies with { items, meta }.
export const listItems = (query) => request('/admin/items', { query }).then((r) => ({ items: r.data, meta: r.meta }));
// One report in full (private details and the writer's contact details, for administrators).
export const getItem = (id) => request(`/items/${id}`).then((r) => r.data.item);
// Close a report (with a note) or open it again.
export const setItemStatus = (id, status, note) => request(`/admin/items/${id}/status`, { method: 'PATCH', body: note ? { status, note } : { status } }).then((r) => r.data.item);
// One page of accounts. Replies with { users, meta }.
export const listUsers = (query) => request('/admin/users', { query }).then((r) => ({ users: r.data, meta: r.meta }));
// Suspend or reactivate an account (or change its role).
export const updateUser = (id, changes) => request(`/admin/users/${id}`, { method: 'PATCH', body: changes }).then((r) => r.data.user);
// One page of claims. Replies with { claims, meta }. The proof is never in a list.
export const listClaims = (query) => request('/admin/claims', { query }).then((r) => ({ claims: r.data, meta: r.meta }));
// One claim in full: the claimant's answers and contact details, and the found report with its private details.
export const getClaim = (id) => request(`/admin/claims/${id}`).then((r) => r.data);
// Approve or reject a claim. `decision` is 'APPROVE' or 'REJECT'; a rejection needs a note, an approval's note is optional.
export const reviewClaim = (id, decision, note) => request(`/admin/claims/${id}/review`, { method: 'PATCH', body: note ? { decision, note } : { decision } }).then((r) => r.data);
