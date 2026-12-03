// A table of reports. Used by the Overview (read only) and by the Reports screen (with buttons).
import { useOptions } from '../context/OptionsContext';
// Load the word helpers.
import { placeLabel, formatDate } from '../utils/labels';
// Load the badges.
import { StatusBadge, TypeBadge } from './Badge';

// The statuses an administrator may close a report from.
const CLOSABLE = ['OPEN', 'POTENTIAL_MATCH', 'UNDER_VERIFICATION', 'APPROVED_FOR_RETURN'];

// Shows the rows. `onView` opens one report; `onClose` and `onReopen` add the action buttons.
export default function ReportsTable({ items, onView, onClose, onReopen }) {
  // The campus places, for place names.
  const { zones } = useOptions();
  // Nothing to show.
  if (items.length === 0) return <p className="empty">No reports found.</p>;
  // Buttons only appear when the screen supplied the actions.
  const hasActions = Boolean(onClose || onReopen);

  // The table, which scrolls sideways on a narrow screen instead of squashing.
  return (
    <div className="table-wrap">
      <table>
        {/* The column titles. */}
        <thead>
          <tr>
            <th scope="col">Photo</th>
            <th scope="col">Report</th>
            <th scope="col">Type</th>
            <th scope="col">Status</th>
            <th scope="col">Reported by</th>
            <th scope="col">Date</th>
            {hasActions ? <th scope="col">Actions</th> : null}
          </tr>
        </thead>
        {/* One row per report. */}
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              {/* A small copy of the first photo, or a plain box. */}
              <td>{item.image ? <img className="thumb" src={item.image.url} alt="" /> : <div className="thumb thumb-empty" aria-hidden="true" />}</td>
              {/* The title (opens the details) and the place. */}
              <td>
                <button type="button" className="link-button" onClick={() => onView(item.id)}>
                  {item.title}
                </button>
                <div className="muted">{placeLabel(zones, item.generalLocation)}</div>
              </td>
              <td>
                <TypeBadge reportType={item.reportType} />
              </td>
              <td>
                <StatusBadge status={item.status} />
              </td>
              {/* Who wrote it. */}
              <td>{item.reporter ? item.reporter.fullName : 'Deleted account'}</td>
              <td>{formatDate(item.createdAt)}</td>
              {/* The close or reopen button, depending on the status. */}
              {hasActions ? (
                <td>
                  {CLOSABLE.includes(item.status) && onClose ? (
                    <button type="button" className="btn btn-small btn-outline" onClick={() => onClose(item)} aria-label={`Close ${item.title}`}>
                      Close
                    </button>
                  ) : null}
                  {item.status === 'CLOSED' && onReopen ? (
                    <button type="button" className="btn btn-small btn-outline" onClick={() => onReopen(item)} aria-label={`Reopen ${item.title}`}>
                      Reopen
                    </button>
                  ) : null}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
