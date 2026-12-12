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

export type AccuracyPoint = {
  label: string;
  correct: number;
  attempted: number;
  href?: string;
  note?: string;
};

export function PerformanceChart({ points, title }: { points: AccuracyPoint[]; title: string }) {
  if (!points.length) return <p>No attempts to show in this period.</p>;
  return <figure className="accuracy-plot" aria-label={title}>
    <div className="accuracy-scale" aria-hidden="true"><span>0%</span><span>50%</span><span>100%</span></div>
    <ol aria-label={title} tabIndex={points.length > 5 ? 0 : undefined}>
      {points.map(p => {
        const rate = p.attempted ? Math.round(100 * p.correct / p.attempted) : null;
        return <li key={p.label}>
          <div>
            <strong>{p.href ? <a href={p.href}>{p.label}</a> : p.label}</strong>
            <small>{p.attempted ? p.correct + " of " + p.attempted + " correct" : "No attempts"}{p.note && " · " + p.note}</small>
            <b>{rate === null ? "—" : rate + "%"}</b>
          </div>
          <div className="accuracy-track" aria-hidden="true"><span style={{ width: (rate ?? 0) + "%" }} /></div>
        </li>;
      })}
    </ol>
  </figure>;
}
