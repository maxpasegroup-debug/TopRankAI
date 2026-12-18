import { reviewedPaperPrice } from "./eva-training";
export const loginBonus = 10;
export const activityPrices = { exam: 10, game: 1, note: 1 } as const;

// Price the full paper once. A shortfall in reviewed inventory must not change the quote.
export function dailyPaperCost(size:number, paid:boolean) {
  const cost=reviewedPaperPrice(size);
  return paid ? cost : Math.min(loginBonus,cost);
}

export function insufficientCredits(available:number,cost:number,member=false) {
  const gap=cost-available;
  const message=available<=0 ? "You’re out of credits." : "You need "+gap+" more credit"+(gap===1?"":"s")+" for this activity.";
  return message+(member ? " Top up in AI Wallet to continue." : " Choose a plan in AI Wallet to continue.");
}
