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
  const questions = new Map(items.map(q => [q.id, q]));
  for (const [id, answer] of Object.entries(answers)) {
    const question = questions.get(id);
    if (!question || (answer !== "" && !question.choices.some(choice => choice.id === answer))) return null;
  }
  return items.reduce((points, question) => points + Number(question.correctId === answers[question.id]), 0);
}
