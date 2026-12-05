// A side panel with everything an administrator may see about one report, private parts included.
import { useEffect } from 'react';
// Load the function that fetches one report.
import { getItem } from '../api/adminApi';
// Load the loading helper.
import useLoad from '../utils/useLoad';
// Load the place names.
import { useOptions } from '../context/OptionsContext';
// Load the word helpers.
import { humanize, placeLabel, formatDate } from '../utils/labels';
// Load the shared pieces.
import { StatusBadge, TypeBadge } from './Badge';
// Load the message box.
import Notice from './Notice';

// One "label: value" line. Nothing is shown when there is no value.
function Row({ label, children }) {
  // Skip empty values.
  if (children === null || children === undefined || children === '') return null;
  // Show the label and the value.
  return (
    <div className="detail-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

// Shows one report. `onClose` closes the panel.
export default function ReportDetail({ id, onClose }) {
  // The campus places, for place names.
  const { zones } = useOptions();
  // Load the report in full.
  const { data: item, error, loading, reload } = useLoad(() => getItem(id), [id]);

  // Let the Escape key close the panel.
  useEffect(() => {
    // Close when Escape is pressed.
    const onKey = (event) => {
      // Close on Escape.
      if (event.key === 'Escape') onClose();
    };
    // Listen for key presses.
    document.addEventListener('keydown', onKey);
    // Stop listening when the panel closes.
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // The panel on top of a dimmed page.
  return (
    <div className="overlay overlay-side">
      <aside className="panel card" role="dialog" aria-modal="true" aria-label="Report details">
        {/* The panel's header with the close button. */}
        <div className="panel-header">
          <h2>Report details</h2>
          <button type="button" className="btn btn-small btn-outline" onClick={onClose} autoFocus>
            Close
          </button>
        </div>

        {/* Waiting for the server. */}
        {loading && !item ? <p>Loading…</p> : null}
        {/* The server could not give the report. */}
        {error ? <Notice onRetry={reload}>{error.message}</Notice> : null}

        {/* The report itself. */}
        {item ? (
          <div>
            {/* The title and the two badges. */}
            <h3>{item.title}</h3>
            <p className="badge-row">
              <TypeBadge reportType={item.reportType} />
              <StatusBadge status={item.status} />
            </p>

            {/* The photos, if there are any. */}
            {item.images && item.images.length > 0 ? (
              <div className="photo-row">
                {item.images.map((image, index) => (
                  <a key={image.publicId} href={image.url} target="_blank" rel="noreferrer">
                    <img src={image.url} alt={`Photo ${index + 1} of the report`} />
                  </a>
                ))}
              </div>
            ) : null}

            {/* What anyone can see. */}
            <h4>Public details</h4>
            <dl>
              <Row label="Description">{item.description}</Row>
              <Row label="Category">{humanize(item.category)}</Row>
              <Row label="Colour">{humanize(item.colour)}</Row>
              <Row label="Brand">{item.brand}</Row>
              <Row label="Place">{[placeLabel(zones, item.generalLocation), item.locationDetail].filter(Boolean).join(': ')}</Row>
              <Row label="Date">{formatDate(item.dateOccurred)}</Row>
              <Row label="Time of day">{humanize(item.approximateTime)}</Row>
              <Row label="Handed to an office">{item.reportType === 'FOUND' ? (item.handedToOffice ? 'Yes' : 'No') : null}</Row>
            </dl>

            {/* What only the writer and administrators can see. */}
            <h4>Private details</h4>
            <dl>
              <Row label="Details only the owner knows">{item.privateDetails || 'None given'}</Row>
              <Row label="Where it is kept">{item.reportType === 'FOUND' ? item.privateStorageLocation || 'Not said' : null}</Row>
            </dl>

            {/* Why and when it was closed, if it was. */}
            {item.status === 'CLOSED' ? (
              <div>
                <h4>Closed</h4>
                <dl>
                  <Row label="When">{formatDate(item.closedAt)}</Row>
                  <Row label="Reason">{item.closeReason || 'No reason recorded'}</Row>
                </dl>
              </div>
            ) : null}

            {/* Who wrote the report and how to reach them. */}
            {item.reporter ? (
              <div>
                <h4>Reported by</h4>
                <dl>
                  <Row label="Name">{item.reporter.fullName}</Row>
                  <Row label="Email">{item.reporter.email}</Row>
                  <Row label="Phone">{item.reporter.phoneNumber}</Row>
                  <Row label="Prefers">{humanize(item.reporter.contactPreference)}</Row>
                </dl>
              </div>
            ) : null}
          </div>
        ) : null}
      </aside>
    </div>
  );
}
