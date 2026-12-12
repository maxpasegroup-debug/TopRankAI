export const evolutionPeriods = [
  { value: "1", label: "Today" }, { value: "2", label: "Last 2 days" },
  { value: "7", label: "Last week" }, { value: "14", label: "Last 2 weeks" },
  { value: "30", label: "Last month" }, { value: "60", label: "Last 2 months" },
  { value: "180", label: "Last 6 months" }, { value: "365", label: "Last year" },
];
type Result = {
  submittedAt: Date | null;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  timeTakenSeconds: number;
};
export function evolutionSeries<T extends Result>(
  rows: T[],
  dayOf: (date: Date) => string,
  first: string,
  last: string,
  daily: boolean,
) {
  const selected = rows.filter(
    (row) =>
      row.submittedAt &&
      dayOf(row.submittedAt) >= first &&
      dayOf(row.submittedAt) <= last,
  );
  const buckets = new Map<
    string,
    { right: number; answered: number; papers: number }
  >();
  let right = 0,
    answered = 0,
    seconds = 0,
    skipped = 0;
  const days = new Set<string>();
  for (const [index, row] of selected.entries()) {
    const day = dayOf(row.submittedAt!),
      key = daily ? "Exam " + (index + 1) : day;
    days.add(day);
    right += row.correctCount;
    answered += row.correctCount + row.incorrectCount;
    seconds += row.timeTakenSeconds;
    skipped += row.unansweredCount;
    const bucket = buckets.get(key) ?? { right: 0, answered: 0, papers: 0 };
    bucket.right = daily ? right : bucket.right + row.correctCount;
    bucket.answered = daily
      ? answered
      : bucket.answered + row.correctCount + row.incorrectCount;
    bucket.papers++;
    buckets.set(key, bucket);
  }
  return {
    selected,
    right,
    answered,
    seconds,
    skipped,
    activeDays: days.size,
    points: [...buckets].map(([label, b]) => ({
      label,
      accuracy: b.answered ? Math.round((100 * b.right) / b.answered) : null,
      correct: b.right,
      volume: b.answered,
      papers: b.papers,
    })),
  };
}
