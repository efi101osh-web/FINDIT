// Dates arrive from the server as UTC midnight ("2026-11-24T00:00:00.000Z") because only the DAY
// matters. All the maths below is done in UTC so a report never shifts by a day on a phone.

// Short month names, counted from 0 to 11.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// The number of milliseconds in one day.
const DAY_MS = 24 * 60 * 60 * 1000;

// Cut a date down to the start of its UTC day, as a number.
const startOfUtcDay = (date) => Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());

/** "24 Nov 2026" */
export function formatDate(iso) {
  // Read the date text.
  const date = new Date(iso);
  // An unreadable date gives empty text.
  if (Number.isNaN(date.getTime())) return '';
  // Build text such as 24 Nov 2026 from the UTC parts.
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/** "Today", "Yesterday", "3 days ago", or the date for anything older than a week. */
export function formatRelativeDay(iso, now = new Date()) {
  // Read the date text.
  const date = new Date(iso);
  // An unreadable date gives empty text.
  if (Number.isNaN(date.getTime())) return '';
  // Count the whole days between that day and today.
  const days = Math.round((startOfUtcDay(now) - startOfUtcDay(date)) / DAY_MS);
  // Today (or a date in the future).
  if (days <= 0) return 'Today';
  // One day ago.
  if (days === 1) return 'Yesterday';
  // Fewer than seven days ago: say how many.
  if (days < 7) return `${days} days ago`;
  // Older than that: show the full date.
  return formatDate(iso);
}

/** "Amina Yusuf" -> "Amina" (for a friendly greeting) */
export function firstName(fullName) {
  // Split on spaces and keep the first word; empty text when there is none.
  return String(fullName || '').trim().split(/\s+/)[0] || '';
}
