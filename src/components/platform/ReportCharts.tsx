const colors = ["#147d82", "#d45456", "#c28b29", "#7768bb", "#3189c6"];
export function Distribution({
  items,
  unit = "",
}: {
  items: { label: string; value: number }[];
  unit?: string;
}) {
  const total = items.reduce((n, x) => n + x.value, 0);
  let offset = 0;
  const stops = items.map(({ value }, i) => {
    const start = offset;
    offset += total ? (100 * value) / total : 0;
    return colors[i % colors.length] + " " + start + "% " + offset + "%";
  });
  return (
    <div className="report-distribution">
      <div
        aria-hidden="true"
        className="report-ring"
        style={{
          background: total
            ? "conic-gradient(" + stops.join(",") + ")"
            : undefined,
        }}
      >
        <strong>{total.toLocaleString("en-IN")}</strong>
      </div>
      <ul>
        {items.map((item, i) => (
          <li key={item.label}>
            <i style={{ background: colors[i % colors.length] }} />
            <span>{item.label}</span>
            <b>
              {item.value.toLocaleString("en-IN")}
              {unit}
            </b>
          </li>
        ))}
      </ul>
    </div>
  );
}
export function TrendLine({
  points,
  label,
  ceiling,
  color = "#188889",
}: {
  points: { label: string; value: number }[];
  label: string;
  ceiling?: number;
  color?: string;
}) {
  if (!points.length) return <p>Results appear after the first submission.</p>;
  const max = ceiling || Math.max(1, ...points.map((p) => p.value)),
    coords = points.map((p, i) => ({
      x: 12 + (i * 376) / Math.max(1, points.length - 1),
      y: 102 - (90 * p.value) / max,
    }));
  return (
    <figure className="report-trend">
      <svg
        viewBox="0 0 400 116"
        role="img"
        aria-label={
          label + " · " + points.map((p) => p.label + " " + p.value).join(", ")
        }
      >
        {[12, 42, 72, 102].map((y) => (
          <path key={y} d={"M10 " + y + "H390"} stroke="var(--tp-line)" />
        ))}
        <polygon fill={color} opacity=".12" points={[coords[0].x+",102", ...coords.map(p=>p.x+","+p.y), coords.at(-1)!.x+",102"].join(" ")} />
        <polyline
          fill="none"
          stroke={color}
          strokeWidth="3"
          points={coords.map(({ x, y }) => x + "," + y).join(" ")}
        />
        {coords.map(({ x, y }, i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="3.5"
            fill="var(--tp-surface)"
            stroke={color}
            strokeWidth="2"
          >
            <title>{points[i].label + " · " + points[i].value}</title>
          </circle>
        ))}
      </svg>
      <figcaption>
        <span>{points[0].label}</span>
        <b>{label}</b>
        <span>{points.at(-1)?.label}</span>
      </figcaption>
    </figure>
  );
}

type PerformancePoint = {
  label: string;
  accuracy: number | null;
  volume: number;
  correct: number;
  papers: number;
};

export function PerformanceChart({ points, daily }: { points: PerformancePoint[]; daily: boolean }) {
  if (!points.length) return <p className="chart-empty">Submit a paper in this period to see your results.</p>;
  const ceiling = Math.max(2, 2 * Math.ceil(Math.max(...points.map(p => p.volume)) / 2));
  const labels = points.map(p => daily ? p.label : new Date(p.label + "T00:00Z").toLocaleDateString("en-IN", {
    day: "numeric", month: "short", timeZone: "UTC",
  }));
  const line = points.map((p, i) => {
    if (p.accuracy === null) return "";
    const command = points[i - 1]?.accuracy != null ? "L" : "M";
    return command + (i + .5) + " " + (100 - p.accuracy);
  }).join(" ");
  const measured = points.filter(p => p.accuracy !== null);
  const first = measured[0];
  const last = measured.at(-1);
  const change = (last?.accuracy ?? 0) - (first?.accuracy ?? 0);
  const reading = !last ? "No questions attempted in this period."
    : measured.length === 1 ? `Your starting accuracy is ${last.accuracy}%. You got ${last.correct} of ${last.volume} attempted questions right.`
    : change === 0 ? `Your accuracy started and ended at ${last.accuracy}%.`
    : `${daily ? "Running accuracy" : "Daily accuracy"} ${change > 0 ? "rose" : "fell"} ${Math.abs(change)} percentage ${Math.abs(change) === 1 ? "point" : "points"}, from ${first.accuracy}% to ${last.accuracy}%.`;

  return <figure className="evo-chart">
    <div className="evo-plot">
      <div className="evo-scale" aria-hidden="true"><span>100%</span><span>50%</span><span>0%</span></div>
      <div className="evo-scroll" dir="rtl" tabIndex={0} role="region" aria-label="Accuracy line and answered question bars. Scroll to see earlier results.">
        <div className="evo-series" dir="ltr" style={{ minWidth: points.length * 5.5 + "rem" }}>
          <svg aria-hidden="true" viewBox={"0 0 " + points.length + " 100"} preserveAspectRatio="none">
            <path d={line} stroke="#d74c77" strokeWidth="2.5" vectorEffect="non-scaling-stroke" fill="none" />
          </svg>
          {points.map((p, i) => (
            <div className="evo-point" key={p.label}>
              <span className="evo-bar" style={{ height: (100 * p.volume / ceiling) + "%" }} />
              {p.accuracy !== null && <span className="evo-point-label" style={{ bottom: p.accuracy + "%" }}>{p.accuracy}%</span>}
              <div className="evo-point-key">
                <strong>{labels[i]}</strong>
                <span>{p.volume} answered</span>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="evo-scale" aria-hidden="true"><span>{ceiling}</span><span>{ceiling / 2}</span><span>0</span></div>
    </div>
    <figcaption>{reading}</figcaption>
    <details>
      <summary>Chart values</summary>
      <div className="evo-values">
        <table>
          <thead><tr><th>{daily ? "After" : "Day"}</th><th>Correct</th><th>Answered</th><th>Accuracy</th></tr></thead>
          <tbody>{points.map(p => <tr key={p.label}>
            <th>{p.label}</th><td>{p.correct}</td><td>{p.volume}</td><td>{p.accuracy === null ? "—" : p.accuracy + "%"}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </details>
  </figure>;
}
