// Every claim, filtered by status, with a button to open one and decide it.
import { useState } from 'react';
// Load the call to the server.
import { listClaims } from '../api/adminApi';
// Load the loading helper.
import useLoad from '../utils/useLoad';
// Load the names of the claim statuses, and the date helper.
import { CLAIM_STATUS_LABELS, CLAIM_STATUS_ORDER, formatDate } from '../utils/labels';
// Load the claim status badge.
import { ClaimBadge } from '../components/Badge';
// Load the panel that shows and decides one claim.
import ClaimDetail from '../components/ClaimDetail';
// Load the page buttons.
import Pagination from '../components/Pagination';
// Load the message box.
import Notice from '../components/Notice';

// How many claims appear on one page.
const PAGE_SIZE = 10;

// Shows the claim list.
export default function ClaimsPage() {
  // Which status is shown. It starts on "Waiting", because those are the ones that need a decision.
  const [status, setStatus] = useState('PENDING');
  // Which page of results is showing.
  const [page, setPage] = useState(1);
  // The id of the claim whose panel is open, if any.
  const [viewing, setViewing] = useState(null);
  // A short "it worked" message.
  const [message, setMessage] = useState(null);

  // Load a page of claims again whenever the page or the filter changes. The oldest come first, so nobody waits for ever.
  const { data, error, loading, reload } = useLoad(() => listClaims({ status, page, limit: PAGE_SIZE }), [status, page]);

  // The person chose another status in the filter: show the first page of it and forget the last message.
  function changeStatus(event) {
    // Remember the choice.
    setStatus(event.target.value);
    // Start from the first page.
    setPage(1);
    // Forget the old message.
    setMessage(null);
  }

  // A decision was saved: close the panel, say what happened and load the list again.
  function reviewed(text) {
    // Close the panel.
    setViewing(null);
    // Say what happened.
    setMessage(text);
    // Show the new state of the list.
    reload();
  }

  // The screen.
  return (
    <div>
      {/* The page title. */}
      <h1>Claims</h1>

      {/* The status filter. */}
      <div className="toolbar">
        <label className="field">
          <span>Status</span>
          <select value={status} onChange={changeStatus}>
            <option value="">All</option>
            {CLAIM_STATUS_ORDER.map((code) => (
              <option key={code} value={code}>
                {CLAIM_STATUS_LABELS[code]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* The result of the last decision. */}
      {message ? <Notice tone="success">{message}</Notice> : null}
      {/* A problem loading the list. */}
      {error ? <Notice onRetry={reload}>{error.message}</Notice> : null}
      {/* Waiting for the first answer. */}
      {loading && !data ? <p>Loading…</p> : null}

      {/* The table and the page buttons. */}
      {data ? (
        <section className="card" aria-busy={loading}>
          {data.claims.length === 0 ? (
            <p className="empty">{status === 'PENDING' ? 'No claims are waiting for a decision.' : 'No claims found.'}</p>
          ) : (
            <div className="table-wrap">
              <table>
                {/* The column titles. */}
                <thead>
                  <tr>
                    <th scope="col">Item</th>
                    <th scope="col">Claimed by</th>
                    <th scope="col">Status</th>
                    <th scope="col">Sent</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                {/* One row per claim. */}
                <tbody>
                  {data.claims.map((claim) => (
                    <tr key={claim.id}>
                      {/* The item's name (opens the claim), or a note when the report is gone. */}
                      <td>
                        {claim.foundItem ? (
                          <button type="button" className="link-button" onClick={() => setViewing(claim.id)}>
                            {claim.foundItem.title}
                          </button>
                        ) : (
                          <span className="muted">Removed report</span>
                        )}
                      </td>
                      {/* Who made the claim. */}
                      <td>{claim.claimant ? claim.claimant.fullName : 'Deleted account'}</td>
                      <td>
                        <ClaimBadge status={claim.status} />
                      </td>
                      <td>{formatDate(claim.createdAt)}</td>
                      {/* The button that opens the claim. */}
                      <td>
                        <button type="button" className="btn btn-small btn-outline" onClick={() => setViewing(claim.id)} aria-label={`${claim.status === 'PENDING' ? 'Review' : 'View'} claim by ${claim.claimant ? claim.claimant.fullName : 'a deleted account'}`}>
                          {claim.status === 'PENDING' ? 'Review' : 'View'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination meta={data.meta} onPage={setPage} />
        </section>
      ) : null}

      {/* The claim panel, with the proof and the decision buttons. */}
      {viewing ? <ClaimDetail id={viewing} onClose={() => setViewing(null)} onReviewed={reviewed} /> : null}
    </div>
  );
}
