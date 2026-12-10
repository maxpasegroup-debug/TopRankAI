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

export function PerformanceChart({points}: {points: {label:string; accuracy:number|null; volume:number}[]}) {
  if (!points.length) return <p className="chart-empty">Submit your first exam in this period to see your accuracy and question count.</p>;
  const max = Math.max(1,...points.map(p=>p.volume)), height=124, top=16, left=38, width=430;
  const x=(i:number)=>left+(i+.5)*width/points.length, y=(n:number)=>top+height*(1-n/100);
  const line=points.map((p,i)=>p.accuracy === null ? "" : ((i && points[i-1].accuracy !== null) ? "L" : "M")+x(i)+" "+y(p.accuracy)).join(" ");
  return <figure className="evo-chart"><svg viewBox="0 0 506 162" role="img" aria-label="Accuracy in percent and number of questions answered">
    {[0,50,100].map(n=><g key={n}><path d={"M"+left+" "+y(n)+"h"+width} stroke="var(--tp-line)" /><text x={left-4} y={y(n)+4} textAnchor="end">{n}%</text><text x={left+width+5} y={y(n)+4}>{Math.round(max*n/100)}</text></g>)}
    {points.map((p,i)=><rect key={p.label} x={x(i)-Math.min(14,width/points.length*.3)} y={y(p.volume/max*100)} width={Math.min(28,width/points.length*.6)} height={height*p.volume/max} rx="2" fill="#37a7a0" opacity=".53"><title>{p.label} · {p.volume} answered</title></rect>)}
    <path d={line} stroke="#d74c77" strokeWidth="3" fill="none" strokeLinejoin="round"/>{points.map((p,i)=>p.accuracy!==null&&<circle key={p.label} cx={x(i)} cy={y(p.accuracy)} r="3.7" fill="#d74c77"><title>{p.label} · {p.accuracy}%</title></circle>)}
  </svg><figcaption><span>{points[0].label}</span><span>{points.length>1 && points.at(-1)?.label}</span></figcaption>
  <details><summary>Chart values</summary><table><thead><tr><th>Period</th><th>Accuracy</th><th>Answered</th></tr></thead><tbody>{points.map(p=><tr key={p.label}><th>{p.label}</th><td>{p.accuracy===null?"—":p.accuracy+"%"}</td><td>{p.volume}</td></tr>)}</tbody></table></details></figure>;
}
