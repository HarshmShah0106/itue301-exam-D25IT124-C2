// Lightweight, data-driven visual analytics using real appointment arrays

const STATUS_META = [
  { key: "booked", label: "Booked", color: "#2563eb" },
  { key: "checked-in", label: "Checked In", color: "#0d9488" },
  { key: "in-consultation", label: "In Consultation", color: "#ea580c" },
  { key: "completed", label: "Completed", color: "#16a34a" },
  { key: "cancelled", label: "Cancelled", color: "#64748b" },
];

export default function AnalyticsCharts({ appointments = [] }) {
  if (!appointments.length) return null;

  const total = appointments.length;
  const counts = STATUS_META.map((item) => ({
    ...item,
    count: appointments.filter((a) => a.status === item.key).length,
  }));

  // Build CSS conic-gradient stops from actual status counts
  let currentDeg = 0;
  const stops = [];
  for (const item of counts) {
    if (item.count === 0) continue;
    const sliceDeg = (item.count / total) * 360;
    stops.push(`${item.color} ${currentDeg}deg ${currentDeg + sliceDeg}deg`);
    currentDeg += sliceDeg;
  }
  const donutGradient =
    stops.length > 0
      ? `conic-gradient(${stops.join(", ")})`
      : "conic-gradient(#e2e8f0 0deg 360deg)";

  const inPersonCount = appointments.filter(
    (a) => a.visitType === "in-person"
  ).length;
  const videoCount = appointments.filter((a) => a.visitType === "video").length;
  const inPersonPct = Math.round((inPersonCount / total) * 100);
  const videoPct = 100 - inPersonPct;

  return (
    <section className="analytics-grid" aria-label="Appointment analytics">
      {/* Status Distribution Donut Chart */}
      <div className="section-card analytics-card">
        <h2 className="section-heading">Status Distribution</h2>
        <div className="donut-layout">
          <div
            className="donut-chart"
            style={{ background: donutGradient }}
            role="img"
            aria-label={`Status distribution across ${total} appointments`}
          >
            <div className="donut-hole">
              <span className="donut-total">{total}</span>
              <span className="donut-sub">Total</span>
            </div>
          </div>

          <ul className="donut-legend">
            {counts.map((item) => (
              <li key={item.key} className="legend-item">
                <span
                  className="legend-dot"
                  style={{ backgroundColor: item.color }}
                />
                <span className="legend-label">{item.label}</span>
                <strong className="legend-count">{item.count}</strong>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* In-Person vs Video Distribution */}
      <div className="section-card analytics-card">
        <h2 className="section-heading">Consultation Mode Mix</h2>
        <div className="mode-bars">
          <div className="mode-bar-item">
            <div className="mode-bar-header">
              <span>In-Person Clinic</span>
              <strong>
                {inPersonCount} ({inPersonPct}%)
              </strong>
            </div>
            <div className="mode-bar-track">
              <div
                className="mode-bar-fill mode-bar-navy"
                style={{ width: `${inPersonPct}%` }}
              />
            </div>
          </div>

          <div className="mode-bar-item">
            <div className="mode-bar-header">
              <span>Video Consultation</span>
              <strong>
                {videoCount} ({videoPct}%)
              </strong>
            </div>
            <div className="mode-bar-track">
              <div
                className="mode-bar-fill mode-bar-teal"
                style={{ width: `${videoPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
