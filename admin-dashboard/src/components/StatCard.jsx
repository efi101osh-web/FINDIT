// One headline number with a label and a short note under it.
export default function StatCard({ label, value, note }) {
  // A white card with the number large.
  return (
    <div className="card stat-card">
      {/* What is being counted. */}
      <p className="stat-label">{label}</p>
      {/* The number itself. */}
      <p className="stat-value">{value}</p>
      {/* A short extra line, when there is one. */}
      {note ? <p className="stat-note">{note}</p> : null}
    </div>
  );
}
