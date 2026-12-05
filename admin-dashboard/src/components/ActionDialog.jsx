// A pop-up that asks "are you sure?", and can also ask for a written reason.
import { useEffect, useState } from 'react';

// Shows the question. `onConfirm(note)` does the work and may throw; its message is shown here.
// `onCancel` closes the pop-up.
export default function ActionDialog({ title, message, noteLabel, noteRequired = false, confirmLabel, danger = false, onConfirm, onCancel }) {
  // What the person has typed as the reason.
  const [note, setNote] = useState('');
  // True while the server is working.
  const [busy, setBusy] = useState(false);
  // A problem to show inside the pop-up.
  const [problem, setProblem] = useState(null);

  // Let the Escape key close the pop-up.
  useEffect(() => {
    // Close when Escape is pressed (but not in the middle of saving).
    const onKey = (event) => {
      // Cancel on Escape, unless saving.
      if (event.key === 'Escape' && !busy) onCancel();
    };
    // Listen for key presses.
    document.addEventListener('keydown', onKey);
    // Stop listening when the pop-up closes.
    return () => document.removeEventListener('keydown', onKey);
  }, [busy, onCancel]);

  // The person pressed the confirm button.
  async function confirm(event) {
    // Do not reload the page.
    event.preventDefault();
    // Remove spaces from the ends of the reason.
    const cleaned = note.trim();
    // A required reason was left empty.
    if (noteRequired && !cleaned) {
      // Say so and stop.
      setProblem('Please write a short reason.');
      // Stop here.
      return;
    }
    // Show that something is happening.
    setBusy(true);
    // Forget any earlier problem.
    setProblem(null);
    // Try to do the action.
    try {
      // Do the work. The caller closes this pop-up when it succeeds.
      await onConfirm(cleaned);
    } catch (error) {
      // Show what went wrong and let the person try again.
      setProblem(error.message || 'Something went wrong.');
      // The work is over.
      setBusy(false);
    }
  }

  // The pop-up on top of a dimmed page.
  return (
    <div className="overlay">
      <form className="dialog card" role="dialog" aria-modal="true" aria-labelledby="dialog-title" onSubmit={confirm}>
        {/* The question. */}
        <h2 id="dialog-title">{title}</h2>
        {/* A sentence of explanation. */}
        <p>{message}</p>
        {/* The box for a written reason, when one is wanted. */}
        {noteLabel ? (
          <label className="field">
            <span>{noteLabel}</span>
            <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} rows={3} autoFocus />
          </label>
        ) : null}
        {/* A problem with what was typed, or with the server. */}
        {problem ? (
          <p className="field-error" role="alert">
            {problem}
          </p>
        ) : null}
        {/* The two buttons. */}
        <div className="dialog-buttons">
          <button type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className={danger ? 'btn btn-danger' : 'btn btn-primary'} disabled={busy} autoFocus={!noteLabel}>
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
