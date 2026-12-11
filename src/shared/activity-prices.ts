export const activityPrices = { exam: 5, game: 1, audioMonth: 50, eva: 1, note: 1 } as const;

export function dailyPaperCost(freshQuestions: number) {
  return Math.max(activityPrices.exam, Math.ceil(Math.max(0, freshQuestions) / 10));
}
