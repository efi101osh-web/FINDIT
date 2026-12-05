// A side panel for deciding one claim: what the claimant said, set beside what the finder recorded privately.
import { useEffect, useState } from 'react';
// Load the functions that fetch and decide a claim.
import { getClaim, reviewClaim } from '../api/adminApi';
// Load the loading helper.
import useLoad from '../utils/useLoad';
// Load the place names.
import { useOptions } from '../context/OptionsContext';
// Load the word helpers.
import { humanize, placeLabel, formatDate } from '../utils/labels';
// Load the shared pieces.
// Load the three badges (the claim's status, lost or found, and the report's status).
import { ClaimBadge, StatusBadge, TypeBadge } from './Badge';
// Load the pop-up that asks for a note and confirms.
import ActionDialog from './ActionDialog';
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

// Shows one claim. `onClose` closes the panel; `onReviewed(message)` is called after a decision was saved.
export default function ClaimDetail({ id, onClose, onReviewed }) {
  // The campus places, for place names.
  const { zones } = useOptions();
  // Load the claim in full.
  const { data, error, loading, reload } = useLoad(() => getClaim(id), [id]);
  // The approve or reject question that is open, if any: 'APPROVE' or 'REJECT'.
  const [decision, setDecision] = useState(null);

  // Let the Escape key close the panel (the question has its own Escape handling).
  useEffect(() => {
    // Close when Escape is pressed, unless a question is open on top.
    const onKey = (event) => {
      // Only the panel's own Escape counts here.
      if (event.key === 'Escape' && !decision) onClose();
    };
    // Listen for key presses.
    document.addEventListener('keydown', onKey);
    // Stop listening when the panel closes or a question opens.
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, decision]);

  // Save the decision, using the note that was typed. It throws when the server refuses, and the question shows why.
  async function decide(note) {
    // Tell the server.
    await reviewClaim(id, decision, note);
    // The question is finished.
    setDecision(null);
    // Tell the screen behind, so it can reload its list and say what happened.
    onReviewed(decision === 'APPROVE' ? 'Claim approved. The item is now approved for return.' : 'Claim rejected.');
  }

  // The panel on top of a dimmed page.
  return (
    <div className="overlay overlay-side">
      <aside className="panel panel-wide card" role="dialog" aria-modal="true" aria-label="Claim details">
        {/* The panel's header with the close button. */}
        <div className="panel-header">
          <h2>Claim details</h2>
          <button type="button" className="btn btn-small btn-outline" onClick={onClose} autoFocus>
            Close
          </button>
        </div>

        {/* Waiting for the server. */}
        {loading && !data ? <p>Loading…</p> : null}
        {/* The server could not give the claim. */}
        {error ? <Notice onRetry={reload}>{error.message}</Notice> : null}

        {/* The claim itself. */}
        {data ? (
          <div>
            {/* The found item's name and the badges. */}
            <h3>{data.foundItem.title}</h3>
            <p className="badge-row">
              <ClaimBadge status={data.claim.status} />
              <TypeBadge reportType={data.foundItem.reportType} />
              <StatusBadge status={data.foundItem.status} />
            </p>
            {/* When the claim was sent. */}
            <p className="muted">Claim sent {formatDate(data.claim.createdAt)}</p>

            {/* A warning when other people are waiting on the same item. */}
            {data.otherActiveClaims > 0 ? (
              <Notice tone="warning">
                {data.otherActiveClaims === 1 ? '1 other claim is' : `${data.otherActiveClaims} other claims are`} waiting on this item. Approving this claim rejects them.
              </Notice>
            ) : null}

            {/* The two sides, next to each other, so the proof can be compared with what the finder wrote. */}
            <div className="compare-grid">
              {/* What the claimant said. */}
              <section aria-label="What the claimant said">
                <h4>What the claimant said</h4>
                <dl>
                  <Row label="Why it is theirs">{data.claim.explanation}</Row>
                  <Row label="Private proof">{data.claim.privateEvidence}</Row>
                </dl>
              </section>
              {/* What the finder recorded privately. */}
              <section aria-label="What the finder recorded">
                <h4>What the finder recorded</h4>
                <dl>
                  <Row label="Private details">{data.foundItem.privateDetails || 'None given'}</Row>
                  <Row label="Where it is kept">{data.foundItem.privateStorageLocation || 'Not said'}</Row>
                  <Row label="Description">{data.foundItem.description}</Row>
                  <Row label="Place found">{[placeLabel(zones, data.foundItem.generalLocation), data.foundItem.locationDetail].filter(Boolean).join(': ')}</Row>
                  <Row label="Colour">{humanize(data.foundItem.colour)}</Row>
                  <Row label="Handed to an office">{data.foundItem.handedToOffice ? 'Yes' : 'No'}</Row>
                </dl>
              </section>
            </div>

            {/* Who made the claim and how to reach them. */}
            {data.claimant ? (
              <div>
                <h4>Claimant</h4>
                <dl>
                  <Row label="Name">{data.claimant.fullName}</Row>
                  <Row label="Email">{data.claimant.email}</Row>
                  <Row label="Phone">{data.claimant.phoneNumber}</Row>
                  <Row label="Prefers">{humanize(data.claimant.contactPreference)}</Row>
                </dl>
              </div>
            ) : (
              <p className="muted">The claimant's account no longer exists.</p>
            )}

            {/* Who found the item and how to reach them. */}
            {data.foundItem.reporter ? (
              <div>
                <h4>Found by</h4>
                <dl>
                  <Row label="Name">{data.foundItem.reporter.fullName}</Row>
                  <Row label="Email">{data.foundItem.reporter.email}</Row>
                  <Row label="Phone">{data.foundItem.reporter.phoneNumber}</Row>
                  <Row label="Prefers">{humanize(data.foundItem.reporter.contactPreference)}</Row>
                </dl>
              </div>
            ) : null}

            {/* The decision, when there is one. */}
            {data.claim.reviewedAt ? (
              <div>
                <h4>Decision</h4>
                <dl>
                  <Row label="When">{formatDate(data.claim.reviewedAt)}</Row>
                  <Row label="Note for the claimant">{data.claim.reviewNote || 'No note'}</Row>
                </dl>
              </div>
            ) : null}

            {/* The buttons, only while the claim is still waiting. */}
            {data.claim.status === 'PENDING' ? (
              <div className="dialog-buttons">
                <button type="button" className="btn btn-danger" onClick={() => setDecision('REJECT')}>
                  Reject claim
                </button>
                <button type="button" className="btn btn-primary" onClick={() => setDecision('APPROVE')}>
                  Approve claim
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </aside>

      {/* The "approve this claim?" question; its note is optional (for example, where to collect the item). */}
      {decision === 'APPROVE' ? (
        <ActionDialog
          title="Approve this claim?"
          message="The item will be approved for return, and any other waiting claims on it are rejected. The claimant sees your note."
          noteLabel="Note for the claimant, such as where to collect it (optional)"
          confirmLabel="Approve claim"
          onConfirm={decide}
          onCancel={() => setDecision(null)}
        />
      ) : null}
      {/* The "reject this claim?" question, which needs a reason. */}
      {decision === 'REJECT' ? (
        <ActionDialog
          title="Reject this claim?"
          message="The claimant sees your reason. If nobody else is waiting, the item is open again."
          noteLabel="Reason (required)"
          noteRequired
          confirmLabel="Reject claim"
          danger
          onConfirm={decide}
          onCancel={() => setDecision(null)}
        />
      ) : null}
    </div>
  );
}
