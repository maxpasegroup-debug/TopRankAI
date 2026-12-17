import { isPaid, planForSubscription } from "./plans";

const levels = ["BEGINNER", "INTERMEDIATE", "ADVANCED", "EXTREME"] as const;
export type DailyLevel = typeof levels[number];
export const EXAM_BREAK_MINUTES = 45;
export const PREPARATION_MINUTES = 10;
export const PREPARATION_MS = PREPARATION_MINUTES * 60_000;
const MINIMUM_PAPER_GAP = 5;
export const validPaperGap = (minutes: number) => Number.isInteger(minutes) && minutes >= MINIMUM_PAPER_GAP && minutes <= 1440;
export function examTime(minutes: number) {
  return new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(minutes * 60000) + " IST";
}

export const DAILY_PAPERS = { BEGINNER: 1, INTERMEDIATE: 2, ADVANCED: 3, EXTREME: 4 } as const;
// Storage bound for the PostgreSQL Int preference. Credits apply to each preparation.
export const MAX_STORED_PAPERS = 2_147_483_647;
export const validPaperCount = (count: number) => Number.isInteger(count) && count >= 1 && count <= MAX_STORED_PAPERS;

export function includedPapers(level: DailyLevel) {
  return DAILY_PAPERS[level];
}

export function mockMonthlyActive(plan: { plan: string; status: string; endsAt: Date | null } | null, now = new Date()) {
  return isPaid(planForSubscription(plan, now));
}

export function paperCount(level: DailyLevel, requested: number | null) {
  return requested ?? includedPapers(level);
}

export type ScheduledPaper = {
  slot: number;
  status: string;
  submittedAt: Date | null;
  attempt: { deadline: Date } | null;
};

// scheduledDate is the UTC date key for the Indian study day. An 08:00 IST
// first sitting opens at 02:30 UTC on that date.
export function dailySchedule(
  day: Date,
  count: number,
  duration: number | number[],
  papers: ScheduledPaper[],
  previousDaySubmission?: Date | null,
  startMinutes = 480,
  gapMinutes = EXAM_BREAK_MINUTES,
) {
  const offset = (startMinutes - 330) * 60_000;
  const configuredStart = day.getTime() + offset;
  const carryOver = previousDaySubmission ? previousDaySubmission.getTime() + gapMinutes * 60_000 : 0;
  let startsAt = new Date(Math.max(configuredStart, carryOver));
  return Array.from({ length: count }, (_, slot) => {
    const paper = papers.find((row) => row.slot === slot);
    const previous = papers.find((row) => row.slot === slot - 1);
    const available = startsAt.getTime() <= Date.now() && (slot === 0 || Boolean(previous?.submittedAt));
    const sitting = { slot, startsAt, available, status: paper?.status ?? "SCHEDULED" };
    const finish = paper?.submittedAt ?? paper?.attempt?.deadline
      ?? new Date(Math.max(Date.now(), startsAt.getTime()) + (typeof duration === "number" ? duration : duration[slot]) * 60_000);
    startsAt = new Date(finish.getTime() + gapMinutes * 60_000);
    return sitting;
  });
}
