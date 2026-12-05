// Every report, with search, filters, and buttons to close or reopen one.
import { useState } from 'react';
// Load the calls to the server.
import { listItems, setItemStatus } from '../api/adminApi';
// Load the helpers.
import useLoad from '../utils/useLoad';
// Load the helper that waits until typing stops.
import useDebounced from '../utils/useDebounced';
// Load the status names.
import { STATUS_LABELS, STATUS_ORDER } from '../utils/labels';
// Load the shared pieces.
import ReportsTable from '../components/ReportsTable';
// Load the report panel.
import ReportDetail from '../components/ReportDetail';
// Load the pop-up that asks for a reason.
import ActionDialog from '../components/ActionDialog';
// Load the page buttons.
import Pagination from '../components/Pagination';
// Load the message box.
import Notice from '../components/Notice';

// How many reports appear on one page.
const PAGE_SIZE = 10;

// Shows the report list.
export default function ReportsPage() {
  // The words typed in the search box (sent to the server after a short pause).
  const [search, setSearch] = useState('');
  // Only lost, only found, or both.
  const [reportType, setReportType] = useState('');
  // Only one status, or all.
  const [status, setStatus] = useState('');
  // Which page of results is showing.
  const [page, setPage] = useState(1);
  // The close or reopen question that is open, if any: { kind, item }.
  const [action, setAction] = useState(null);
  // The report whose details are open, if any.
  const [viewing, setViewing] = useState(null);
  // A short "it worked" message.
  const [message, setMessage] = useState(null);

  // The search words after the person stops typing. The server needs at least two letters.
  const settled = useDebounced(search.trim());
  // Only send a search that is long enough.
  const q = settled.length >= 2 ? settled : '';

  // Load a page of reports again whenever the page or a filter changes.
  const { data, error, loading, reload } = useLoad(() => listItems({ q, reportType, status, page, limit: PAGE_SIZE }), [q, reportType, status, page]);

  // Close the report that the pop-up is about, using the reason that was typed.
  async function closeReport(note) {
    // Tell the server.
    await setItemStatus(action.item.id, 'CLOSED', note);
    // The pop-up is finished.
    setAction(null);
    // Say what happened.
    setMessage('Report closed.');
    // Show the new state of the list.
    reload();
  }

  // Open the report that the pop-up is about.
  async function reopenReport() {
    // Tell the server.
    await setItemStatus(action.item.id, 'OPEN');
    // The pop-up is finished.
    setAction(null);
    // Say what happened.
    setMessage('Report reopened.');
    // Show the new state of the list.
    reload();
  }

  // The screen.
  return (
    <div>
      {/* The page title. */}
      <h1>Reports</h1>

      {/* The search box and the two filters. */}
      <div className="toolbar">
        <label className="field">
          <span>Search</span>
          <input type="search" value={search} placeholder="Title, description, place…" onChange={(event) => {
            // Remember what was typed.
            setSearch(event.target.value);
            // Show the first page of the new results.
            setPage(1);
          }} />
        </label>
        <label className="field">
          <span>Type</span>
          <select value={reportType} onChange={(event) => {
            // Remember the chosen type.
            setReportType(event.target.value);
            // Show the first page of the new results.
            setPage(1);
          }}>
            <option value="">All</option>
            <option value="LOST">Lost</option>
            <option value="FOUND">Found</option>
          </select>
        </label>
        <label className="field">
          <span>Status</span>
          <select value={status} onChange={(event) => {
            // Remember the chosen status.
            setStatus(event.target.value);
            // Show the first page of the new results.
            setPage(1);
          }}>
            <option value="">All</option>
            {STATUS_ORDER.map((code) => (
              <option key={code} value={code}>
                {STATUS_LABELS[code]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* The result of the last close or reopen. */}
      {message ? <Notice tone="success">{message}</Notice> : null}
      {/* A problem loading the list. */}
      {error ? <Notice onRetry={reload}>{error.message}</Notice> : null}
      {/* Waiting for the first answer. */}
      {loading && !data ? <p>Loading…</p> : null}

      {/* The table and the page buttons. */}
      {data ? (
        <section className="card" aria-busy={loading}>
          <ReportsTable items={data.items} onView={setViewing} onClose={(item) => {
              // Forget the last message.
              setMessage(null);
              // Ask the administrator to confirm closing this report.
              setAction({ kind: 'close', item });
            }}
            onReopen={(item) => {
              // Forget the last message.
              setMessage(null);
              // Ask the administrator to confirm reopening this report.
              setAction({ kind: 'reopen', item });
            }}
          />
          <Pagination meta={data.meta} onPage={setPage} />
        </section>
      ) : null}

      {/* The "close this report?" question, which needs a reason. */}
      {action && action.kind === 'close' ? (
        <ActionDialog
          title={`Close “${action.item.title}”?`}
          message="Everyone except its owner and the administrators will stop seeing this report. The reason is kept with it."
          noteLabel="Reason (required)"
          noteRequired
          confirmLabel="Close report"
          danger
          onConfirm={closeReport}
          onCancel={() => setAction(null)}
        />
      ) : null}
      {/* The "reopen this report?" question. */}
      {action && action.kind === 'reopen' ? (
        <ActionDialog
          title={`Reopen “${action.item.title}”?`}
          message="The report will be open again and everyone will be able to see it."
          confirmLabel="Reopen report"
          onConfirm={reopenReport}
          onCancel={() => setAction(null)}
        />
      ) : null}
      {/* The details panel. */}
      {viewing ? <ReportDetail id={viewing} onClose={() => setViewing(null)} /> : null}
    </div>
  );
}
