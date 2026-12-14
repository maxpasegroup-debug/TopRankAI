import { examAnnouncements, type ExamAnnouncement } from "@/data/exam-announcements";
import { localDateKey } from "./utils";

export const verifiedOn = "2026-12-14";
const monthFormat = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" });

export function upcomingExams(now = new Date()) {
  const today = localDateKey(now);
  return examAnnouncements
    .flatMap(item => {
      // Keep each label within one month, including notices that span two months.
      const dates = item.dates.filter(date => date >= today);
      return Array.from(new Set(dates.map(date => date.slice(0, 7))), month => ({
        ...item, dates: dates.filter(date => date.startsWith(month)),
      }));
    })
    .sort((a, b) => a.dates[0].localeCompare(b.dates[0]) || a.name.localeCompare(b.name));
}

export function sittingLabel(event: ExamAnnouncement) {
  const days = event.dates.map(date => Number(date.slice(-2)));
  const runs: string[] = [];
  for (let i = 0; i < days.length; i++) {
    const first = days[i];
    while (days[i + 1] === days[i] + 1) i++;
    runs.push(first === days[i] ? String(first) : first + "–" + days[i]);
  }
  const date = event.dates[0];
  return [
    event.startOnly && "Starts", runs.join(", "), monthFormat.format(new Date(date)), date.slice(0, 4),
  ].filter(Boolean).join(" ");
}
