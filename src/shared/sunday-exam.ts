const DAY = 86_400_000;
export function sundayWindow(now = new Date()) {
  const local = new Date(+now + 330 * 60_000);
  const day = Date.UTC(
    local.getUTCFullYear(),
    local.getUTCMonth(),
    local.getUTCDate(),
  );
  const weekday = local.getUTCDay();
  const key = (n: number) => new Date(n).toISOString().slice(0, 10);
  return {
    open: weekday === 0,
    next: key(day + ((7 - weekday) % 7) * DAY),
    latest: key(day - weekday * DAY),
  };
}
export type WeeklyQuestion = {
  id: string;
  text: string;
  choices: { id: string; text: string }[];
};
export type MarkedWeeklyQuestion = WeeklyQuestion & { correctId: string };
export function weeklyScore(
  items: MarkedWeeklyQuestion[],
  answers: Record<string, string>,
) {
  if (
    Object.keys(answers).length !== items.length ||
    items.some((q) => !q.choices.some((c) => c.id === answers[q.id]))
  )
    return null;
  return items.reduce(
    (total, q) => total + Number(q.correctId === answers[q.id]),
    0,
  );
}

// A separate leaderboard lets learners try the competition between Sundays.
export const rankingPractice = "general-practice-1";
