import { examAnnouncements, type ExamAnnouncement } from "@/data/exam-announcements";
import { localDateKey } from "./utils";

export const verifiedOn = "2026-12-14";
const monthFormat = new Intl.DateTimeFormat("en-IN", { month: "long", timeZone: "UTC" });
const weekday = new Intl.DateTimeFormat("en-IN", { weekday: "long", timeZone: "UTC" });
const tokens = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

export function upcomingExams(now = new Date()) {
  const today = localDateKey(now);
  return examAnnouncements
    .map(item => ({ ...item, dates: item.dates.filter(date => date >= today) }))
    .filter(item => item.dates.length)
    .sort((a, b) => a.dates[0].localeCompare(b.dates[0]) || a.name.localeCompare(b.name));
}

export function monthOf(date: string) {
  return monthFormat.format(new Date(date));
}

export function calendarMonths(events: ExamAnnouncement[], search = "") {
  const terms = tokens(search);
  const months = new Map<string, ExamAnnouncement[]>();
  for (const event of events) {
    const words = tokens([event.code, event.name, event.stage].join(" "));
    if (!terms.every(term => words.some(word => word.startsWith(term)))) continue;
    for (const month of new Set(event.dates.map(date => date.slice(0, 7)))) {
      const rows = months.get(month) ?? [];
      rows.push({ ...event, dates: event.dates.filter(date => date.startsWith(month)) });
      months.set(month, rows);
    }
  }
  return [...months].sort(([a],[b]) => a.localeCompare(b)).map(([id, rows]) => ({
    id, name: monthOf(id + "-01"), year: id.slice(0, 4),
    rows: rows.sort((a, b) => a.dates[0].localeCompare(b.dates[0])),
  }));
}

// Each row belongs to one month. Compress adjacent days only.
export function sittingLabel(event: ExamAnnouncement) {
  const days = event.dates.map(date => Number(date.slice(-2)));
  const runs: string[] = [];
  for (let i = 0; i < days.length; i++) {
    const first = days[i];
    while (days[i + 1] === days[i] + 1) i++;
    runs.push(first === days[i] ? String(first) : first + "–" + days[i]);
  }
  const date = event.dates[0];
  return {
    days: runs.join(", "),
    month: monthOf(date).slice(0, 3),
    weekday: days.length === 1 ? weekday.format(new Date(date)) : null,
    year: date.slice(0, 4),
  };
}
