// A message box. Errors are announced to screen readers straight away.
export default function Notice({ tone = 'error', children, onRetry }) {
  // Show the message, with a "Try again" button when there is something to retry.
  return (
    <div className={`notice notice-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      {/* The words. */}
      <span>{children}</span>
      {/* The retry button, when one was asked for. */}
      {onRetry ? (
        <button type="button" className="btn btn-small btn-outline" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}
