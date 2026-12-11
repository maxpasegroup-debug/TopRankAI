export const targetDateHint = "Choose a target date at least 7 days from today.";

// Learner schedules use the Indian calendar, including during the UTC date rollover.
export function earliestExamDate(now = new Date()) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
  const boundary = new Date(today + "T00:00:00Z");
  boundary.setUTCDate(boundary.getUTCDate() + 7);
  return boundary.toISOString().slice(0, 10);
}
