"use client";

import { useId, useState } from "react";
import { Area, Bar, CartesianGrid, ComposedChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { activityBuckets } from "@/shared/report-periods";
import "./report-charts.css";

const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const colors = ["#20988d", "#d65271", "#d89635", "#7768bb", "#3189c6"];

export function Distribution({ items, unit }: {
  items: { label: string; value: number }[];
  unit: string;
}) {
  const total = items.reduce((n, item) => n + item.value, 0);
  const slices = items.map((item, i) => ({ ...item, fill: colors[i % colors.length] }));
  if (!total) return <p>No {unit} to show yet.</p>;
  return (
    <div className="chart-breakdown">
      <div className="chart-donut">
        <div aria-hidden="true">
          <PieChart width={142} height={142}>
            <Pie data={slices} dataKey="value" nameKey="label" cx="50%" cy="50%" innerRadius={51}
              outerRadius={66} paddingAngle={2} stroke="none" startAngle={90} endAngle={-270} isAnimationActive={false} />
          </PieChart>
        </div>
        <div><strong title={number.format(total)}>{total > 99999 ? compact.format(total) : number.format(total)}</strong>
          <span>{total === 1 ? unit.slice(0,-1) : unit}</span></div>
      </div>
      <ul>
        {slices.map(item => (
          <li key={item.label}>
            <i style={{ background: item.fill }} />
            <span>{item.label}</span>
            <b>{number.format(item.value)}</b>
            <small>{Math.round(item.value * 100 / total)}%</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

type ChartPoint = { label: string; range: string; value: number | null; note?: string };

function Plot({ data, metric, bars, currency, percent }: {
  data: ChartPoint[]; metric: string; bars?: boolean; currency?: boolean; percent?: boolean;
}) {
  const gradient = useId();
  const color = bars ? "var(--chart-bars)" : "var(--chart-line)";
  const display = (n: number, short = false) => (currency ? "₹" : "") +
    (short && Math.abs(n) >= 10000 ? compact : number).format(n) + (percent ? "%" : "");
  const maximum = data.reduce((max, p) => Math.max(max, p.value ?? 0), 0);
  const smallCount = !percent && !currency && maximum > 0 && maximum < 4;
  return <div className="activity-plot">
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <ComposedChart data={data} margin={{ top: 10, left: 0, bottom: 4, right: 12 }} aria-label={metric}>
        <defs>
          <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={.24} />
            <stop offset="100%" stopColor={color} stopOpacity={.015} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--tp-line-strong)" strokeDasharray="3 4" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={9} minTickGap={16}
          tick={{ fontSize: 12, fill: "var(--tp-muted)" }} interval="preserveStartEnd" />
        <YAxis width={currency ? 64 : 45} allowDecimals={!!currency} domain={percent ? [0,100] : [0, smallCount ? maximum : "auto"]}
          tickFormatter={value => display(value, true)} tickLine={false} axisLine={false}
          ticks={percent ? [0,25,50,75,100] : smallCount ? Array.from({length:maximum+1}, (_,i) => i) : undefined} tick={{ fontSize: 12, fill: "var(--tp-muted)" }} />
        <Tooltip filterNull={false} isAnimationActive={false}
          cursor={bars ? { fill: "var(--tp-brand-soft)" } : { stroke: color, strokeDasharray: "4 4" }}
          content={({ active, payload }) => {
            const point: ChartPoint | undefined = payload?.[0]?.payload;
            if (!active || !point) return null;
            return <div className="chart-tooltip">
              <strong>{point.range}</strong>
              <span>{metric} · {point.value === null ? "No attempts" : display(point.value)}</span>
              {point.note && <span>{point.note}</span>}
            </div>;
          }} />
        {bars ? <Bar name={metric} dataKey="value" maxBarSize={46} fill={color} radius={[5,5,0,0]} isAnimationActive={false} />
          : <Area type="linear" name={metric} dataKey="value" stroke={color} fill={"url(#" + gradient + ")"}
              strokeWidth={2.5} dot={data.length <= 32 ? { r: 3.5, fill: "var(--tp-surface)", strokeWidth: 2 } : false}
              connectNulls={false} isAnimationActive={false} />}
      </ComposedChart>
    </ResponsiveContainer>
  </div>;
}

export function TrendLine({ points, label, bars, currency }: {
  points: { label: string; value: number }[];
  label: string; bars?: boolean; currency?: boolean;
}) {
  const { rows, interval } = activityBuckets(points);
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const display = (n: number) => (currency ? "₹" : "") + number.format(n);
  const peak = rows.reduce<typeof rows[number] | undefined>((best, row) =>
    best && best.value >= row.value ? best : row, undefined);
  return <figure className="activity-figure">
    <figcaption>{label} per {interval} {currency && "(INR)"} · IST</figcaption>
    {rows.some(row => row.value !== 0) ? <>
      <Plot data={rows} metric={label} bars={bars || rows.length === 1} currency={currency} />
      <div className="activity-summary">
        <span>Total <strong>{display(total)}</strong></span>
        {peak && rows.length > 1 && <span>Peak <strong>{display(peak.value)}</strong> · {peak.range}</span>}
      </div>
      <details><summary>Chart values</summary>
        <table><thead><tr><th>Dates (IST)</th><th>{label}</th></tr></thead>
          <tbody>{rows.map(p => <tr key={p.range}><th>{p.range}</th><td>{display(p.value)}</td></tr>)}</tbody>
        </table>
      </details>
    </> : <p className="chart-empty">No {label.toLowerCase()} in this period.</p>}
  </figure>;
}

type PerformancePoint = { label: string; accuracy: number | null; volume: number; correct: number; papers: number };

export function PerformanceChart({ points, daily }: { points: PerformancePoint[]; daily: boolean }) {
  const [volume, setVolume] = useState(false);
  if (!points.length) return <p className="chart-empty">Submit a paper in this period to see your results.</p>;
  const measured = points.filter(p => p.accuracy !== null);
  const first = measured[0];
  const last = measured.at(-1);
  const change = (last?.accuracy ?? 0) - (first?.accuracy ?? 0);
  const reading = !last ? "No questions attempted in this period."
    : measured.length === 1 ? `Your starting accuracy is ${last.accuracy}%. You got ${last.correct} of ${last.volume} attempted questions right.`
    : change === 0 ? `Your accuracy started and ended at ${last.accuracy}%.`
    : `${daily ? "Running accuracy" : "Daily accuracy"} ${change > 0 ? "rose" : "fell"} ${Math.abs(change)} percentage ${Math.abs(change) === 1 ? "point" : "points"}, from ${first.accuracy}% to ${last.accuracy}%.`;
  const rows = points.map(p => {
    const label = daily ? p.label : date.format(new Date(p.label + "T00:00Z"));
    const accuracy = p.accuracy === null ? "No attempts" : p.accuracy + "% accuracy";
    return { label, range: daily ? "After " + label : label + " · " + p.papers + (p.papers === 1 ? " paper" : " papers"),
      value: volume ? p.volume : p.accuracy,
      note: volume ? accuracy : p.correct + " correct · " + p.volume + " answered" };
  });
  const answered = daily ? points[points.length-1].volume : points.reduce((sum, p) => sum + p.volume, 0);
  return <figure className="activity-figure">
    <div role="group" aria-label="Chart measure" className="chart-metric">
      <button type="button" aria-pressed={!volume} onClick={() => setVolume(false)}>Accuracy (%)</button>
      <button type="button" aria-pressed={volume} onClick={() => setVolume(true)}>Questions answered</button>
    </div>
    {measured.length > 0 && <Plot data={rows} metric={volume ? "Answered" : "Accuracy"} bars={volume || (measured.length === 1 && !!last?.accuracy)} percent={!volume} />}
    <figcaption>{volume ? number.format(answered) + " questions answered " + (daily ? "today." : "across the selected days.") : reading}</figcaption>
    <details>
      <summary>Chart values</summary>
      <table>
        <thead><tr><th>{daily ? "After" : "Day"}</th><th>Correct</th><th>Answered</th><th>Accuracy</th></tr></thead>
        <tbody>{points.map((p, i) => <tr key={p.label}>
          <th>{rows[i].label}</th><td>{p.correct}</td><td>{p.volume}</td><td>{p.accuracy === null ? "—" : p.accuracy + "%"}</td>
        </tr>)}</tbody>
      </table>
    </details>
  </figure>;
}
