// Small coloured labels: a report's status, lost or found, an account's status.
import { STATUS_LABELS, humanize } from '../utils/labels';

// A label with a colour that says what kind of thing it is.
export function Badge({ tone = 'neutral', children }) {
  // The colour comes from a CSS class, so the look is in one place (styles/app.css).
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

// The colour for each report status, following the design tokens.
const STATUS_TONES = {
  OPEN: 'primary',
  POTENTIAL_MATCH: 'warning',
  UNDER_VERIFICATION: 'primary',
  APPROVED_FOR_RETURN: 'success',
  RETURNED: 'success',
  CLOSED: 'neutral',
};

// A report's status as a badge.
export function StatusBadge({ status }) {
  // Pick the colour and the words.
  return <Badge tone={STATUS_TONES[status] || 'neutral'}>{STATUS_LABELS[status] || humanize(status)}</Badge>;
}

// Whether a report is lost or found, as a badge.
export function TypeBadge({ reportType }) {
  // Lost items are shown in a warm colour, found items in a calm one.
  return <Badge tone={reportType === 'LOST' ? 'warning' : 'success'}>{reportType === 'LOST' ? 'Lost' : 'Found'}</Badge>;
}

// An account's status as a badge.
export function AccountBadge({ status }) {
  // Suspended accounts stand out in red.
  return <Badge tone={status === 'SUSPENDED' ? 'error' : 'success'}>{status === 'SUSPENDED' ? 'Suspended' : 'Active'}</Badge>;
}
