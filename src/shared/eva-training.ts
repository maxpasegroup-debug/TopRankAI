export const practicePrices = {
  10: 3,
  25: 3,
  50: 6,
  100: 10,
  180: 15,
} as const;
export type PracticeSize = keyof typeof practicePrices;
export function reviewedPaperPrice(n: number) {
  return n <= 25 ? 3 : n <= 50 ? 6 : (practicePrices[n as PracticeSize] ?? 10);
}
export function offerFor(question: string) {
  const text = question.toLowerCase();
  if (
    /\b(advanced analysis|performance analysis|analyse my performance|deep analysis)\b/.test(
      text,
    )
  )
    return {
      kind: "analysis",
      title: "Performance analysis",
      label: "Analyse results",
      credits: 3,
    } as const;
  if (
    /\b(solve step by step|advanced solution|prove that|advanced problem|full solution|derive the)\b/.test(
      text,
    )
  )
    return {
      kind: "solve",
      title: "Worked solution",
      label: "Solve in detail",
      credits: 2,
    } as const;
  if (/\b(generate|make|write|create|prepare)\b.*\bnotes?\b/.test(text))
    return {
      kind: "notes",
      title: "Text study notes",
      label: "Create notes",
      credits: 1,
    } as const;
  if (
    /\b(study plan|training plan|plan today.s training|plan my week)\b/.test(
      text,
    )
  )
    return {
      kind: "plan",
      title: "Personal study plan",
      label: "Create plan",
      credits: 1,
    } as const;
  if (
    !/\b(struggling|struggle|practi[cs]e|test me|test my knowledge|quiz|weak in|questions on|questions about|mock exam)\b/.test(
      text,
    )
  )
    return null;
  const number = text.match(
    /\b(\d+)\s*[- ]?\s*(?:questions?|q\b|item|mcq|mock|practice)/,
  )?.[1];
  const count = Number(number ?? 25) as PracticeSize;
  // Full examinations require the official scheduled pattern, never an ad hoc quiz.
  if (count === 180 || /\bmock exam/.test(text))
    return {
      kind: "exam",
      title: "Scheduled exam",
      label: "View exam schedule",
      credits: practicePrices[180],
    } as const;
  if (!(count in practicePrices)) return null;
  const minutes = Math.ceil(count * 0.8);
  const topic = question
    .match(
      /(?:struggling with|struggle with|weak in|(?:questions?|quiz|practice|test me) (?:on|about|in))\s+(.{2,75}?)(?:\s+(?:questions?|mcqs?))?[.?!]*$/i,
    )?.[1]
    ?.trim();
  return {
    kind: "practice",
    count,
    minutes,
    topic,
    title: topic ? topic + " practice" : "Exam practice",
    label: "Start practice",
    credits: practicePrices[count],
  } as const;
}
export type Offer = NonNullable<ReturnType<typeof offerFor>>;
