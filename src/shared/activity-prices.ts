export const loginBonus = 10;
export const activityPrices = { exam: 10, game: 1, audioMonth: 50, eva: 1, note: 1 } as const;

// All supported paper lengths use the same price, regardless of question source.
export function dailyPaperCost(_freshQuestions?: number) {
  return activityPrices.exam;
}

export function insufficientCredits(available:number,cost:number,member=false) {
  const gap=cost-available;
  const message=available<=0 ? "You’re out of credits." : "You need "+gap+" more credit"+(gap===1?"":"s")+" for this activity.";
  return message+(member ? " Top up in AI Wallet to continue." : " Choose a plan in AI Wallet to continue.");
}
