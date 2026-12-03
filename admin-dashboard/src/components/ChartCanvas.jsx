// A chart drawn by Chart.js, wrapped so React can create and clean it up properly.
import { useEffect, useRef } from 'react';
// Load Chart.js with all its chart types ready to use.
import Chart from 'chart.js/auto';

// Draws a bar or doughnut chart. `description` is read aloud by screen readers, because a
// picture of a chart is not readable by itself.
export default function ChartCanvas({ type, labels, values, colors, description }) {
  // Points at the <canvas> element Chart.js draws on.
  const canvas = useRef(null);

  // Draw the chart when the numbers change, and remove it when they change again or the screen closes.
  useEffect(() => {
    // Create the chart.
    const chart = new Chart(canvas.current, {
      type,
      data: { labels, datasets: [{ data: values, backgroundColor: colors, borderWidth: 0 }] },
      options: {
        // Fill the box it is placed in.
        responsive: true,
        maintainAspectRatio: false,
        // Only the doughnut needs a legend; the bars are labelled on the axis.
        plugins: { legend: { display: type === 'doughnut', position: 'bottom' } },
        // Bars: start at zero and count in whole numbers.
        scales: type === 'bar' ? { y: { beginAtZero: true, ticks: { precision: 0 } } } : undefined,
      },
    });
    // Clean up the old chart so charts do not pile up.
    return () => chart.destroy();
    // Redraw when the numbers or the colours change.
  }, [type, labels, values, colors]);

  // The box the chart lives in.
  return (
    <div className="chart-box">
      {/* The drawing surface, described for screen readers. */}
      <canvas ref={canvas} role="img" aria-label={description} />
    </div>
  );
}
