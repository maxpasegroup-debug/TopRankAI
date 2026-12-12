const DAY = 86_400_000;
export const RANKING_SIZE = 50;
export function rankingStart(day: string) {
  return new Date(day + "T10:00:00+05:30");
}

// The previous sitting remains available until the next Sunday at 10 AM IST.
export function sundayWindow(now = new Date()) {
  const local = new Date(+now + 330 * 60_000);
  const date = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  const sunday = date - local.getUTCDay() * DAY;
  const latest = sunday - (local.getUTCDay() === 0 && local.getUTCHours() < 10 ? 7 * DAY : 0);
  const key = (n: number) => new Date(n).toISOString().slice(0, 10);
  return { open: date === latest, latest: key(latest), next: key(latest + 7 * DAY) };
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
  if (!items.length || Object.keys(answers).length !== items.length) return null;
  const questions = new Map(items.map(q => [q.id, q]));
  for (const [id, answer] of Object.entries(answers)) {
    const question = questions.get(id);
    if (!question || !question.choices.some(choice => choice.id === answer)) return null;
  }
  return items.reduce((points, question) => points + Number(question.correctId === answers[question.id]), 0);
}

export function rankTime(seconds: number | null | undefined) {
  if (seconds == null) return "—";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return (hours ? hours + ":" + String(minutes).padStart(2, "0") : String(minutes)) + ":" + String(seconds % 60).padStart(2, "0");
}
