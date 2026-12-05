// The first screen: a few headline numbers, two charts and the newest reports (and a prompt when claims are waiting).
import { useMemo, useState } from 'react';
// Load the function that fetches the numbers.
import { getOverview } from '../api/adminApi';
// Load the loading helper.
import useLoad from '../utils/useLoad';
// Load the labels for statuses.
import { STATUS_LABELS, STATUS_ORDER } from '../utils/labels';
// Load the shared pieces.
import StatCard from '../components/StatCard';
// Load the chart.
import ChartCanvas from '../components/ChartCanvas';
// Load the reports table.
import ReportsTable from '../components/ReportsTable';
// Load the report panel.
import ReportDetail from '../components/ReportDetail';
// Load the message box.
import Notice from '../components/Notice';

// Chart colours (the FINDIT purple, and the warning colour used as a fill only).
const LOST_FOUND_COLORS = ['#D89527', '#51258A'];
// One colour for all the status bars.
const STATUS_COLORS = ['#7652A8'];

// Shows the overview. `onNavigate` switches to another screen.
export default function OverviewPage({ onNavigate }) {
  // Load the numbers.
  const { data, error, loading, reload } = useLoad(getOverview, []);
  // The report whose details are open, if any.
  const [viewing, setViewing] = useState(null);

  // The numbers for the status chart, in a fixed order, only recalculated when the data changes.
  const statusChart = useMemo(() => {
    // No data yet.
    if (!data) return null;
    // Words for the axis, and the counts for the bars.
    return { labels: STATUS_ORDER.map((status) => STATUS_LABELS[status]), values: STATUS_ORDER.map((status) => data.items.byStatus[status] || 0) };
  }, [data]);
  // The numbers for the lost-versus-found chart.
  const typeChart = useMemo(() => (data ? { labels: ['Lost', 'Found'], values: [data.items.lost.total, data.items.found.total] } : null), [data]);

  // The screen.
  return (
    <div>
      {/* The page title. */}
      <h1>Overview</h1>

      {/* Waiting, or a problem. */}
      {loading && !data ? <p>Loading…</p> : null}
      {error ? <Notice onRetry={reload}>{error.message}</Notice> : null}

      {/* The numbers and charts, once they have arrived. */}
      {data ? (
        <div>
          {/* Five headline numbers. */}
          <div className="stat-grid">
            <StatCard label="Accounts" value={data.users.total} note={`${data.users.active} active`} />
            <StatCard label="Suspended accounts" value={data.users.suspended} />
            <StatCard label="Active lost reports" value={data.items.lost.active} note={`${data.items.lost.total} in total`} />
            <StatCard label="Active found reports" value={data.items.found.active} note={`${data.items.found.total} in total`} />
            <StatCard label="Claims waiting" value={data.claims.waiting} note={`${data.claims.total} in total`} />
          </div>

          {/* A prompt to decide the claims that are waiting. */}
          {data.claims.waiting > 0 ? (
            <div className="notice notice-warning" role="status">
              <span>{data.claims.waiting === 1 ? '1 claim is' : `${data.claims.waiting} claims are`} waiting for a decision.</span>
              <button type="button" className="btn btn-small btn-outline" onClick={() => onNavigate('claims')}>
                Review claims
              </button>
            </div>
          ) : null}

          {/* Two charts side by side. */}
          <div className="chart-grid">
            <section className="card">
              <h2>Lost and found</h2>
              <ChartCanvas
                type="doughnut"
                labels={typeChart.labels}
                values={typeChart.values}
                colors={LOST_FOUND_COLORS}
                description={`Reports in total: ${typeChart.values[0]} lost and ${typeChart.values[1]} found.`}
              />
            </section>
            <section className="card">
              <h2>Reports by status</h2>
              <ChartCanvas
                type="bar"
                labels={statusChart.labels}
                values={statusChart.values}
                colors={STATUS_COLORS}
                description={`Reports by status: ${statusChart.labels.map((label, index) => `${label} ${statusChart.values[index]}`).join(', ')}.`}
              />
            </section>
          </div>

          {/* The newest reports. */}
          <section className="card">
            <div className="section-header">
              <h2>Newest reports</h2>
              <button type="button" className="btn btn-small btn-outline" onClick={() => onNavigate('reports')}>
                See all reports
              </button>
            </div>
            <ReportsTable items={data.recentItems} onView={setViewing} />
          </section>
        </div>
      ) : null}

      {/* The details panel. */}
      {viewing ? <ReportDetail id={viewing} onClose={() => setViewing(null)} /> : null}
    </div>
  );
}
