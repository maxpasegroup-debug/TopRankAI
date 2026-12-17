export const adminPeriods = [
  { value: "1", label: "Today" },
  { value: "2", label: "Last 2 days" },
  { value: "7", label: "1 week · 7 days" },
  { value: "14", label: "2 weeks · 14 days" },
  { value: "30", label: "1 month · 30 days" },
  { value: "60", label: "2 months · 60 days" },
  { value: "90", label: "3 months · 90 days" },
  { value: "180", label: "6 months · 180 days" },
  { value: "365", label: "Last year" },
];

const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const month = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
const dated = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const utc = (day: string) => new Date(day + "T00:00Z");

export function activityBuckets(points: { label: string; value: number }[]) {
  const interval = points.length > 90 ? "month" : points.length > 31 ? "week" : "day";
  const groups = new Map<string, { start: string; end: string; value: number }>();
  for (const point of points) {
    const day = utc(point.label);
    // Weeks start on Monday. Keep partial weeks and months inside the selected dates.
    const key = interval === "month" ? point.label.slice(0, 7)
      : interval === "week" ? String(+day - ((day.getUTCDay() + 6) % 7) * 86400000) : point.label;
    const bucket = groups.get(key) ?? { start: point.label, end: point.label, value: 0 };
    bucket.end = point.label;
    bucket.value += point.value;
    groups.set(key, bucket);
  }
  const fullDate = interval === "month" || points[0]?.label.slice(0,4) !== points.at(-1)?.label.slice(0,4) ? dated : date;
  const rows = [...groups.values()].map(({ start, end, value }) => ({
    label: (interval === "month" ? month : date).format(utc(start)),
    range: fullDate.format(utc(start)) + (start === end ? "" : " – " + fullDate.format(utc(end))),
    value,
  }));
  return { rows, interval };
}
