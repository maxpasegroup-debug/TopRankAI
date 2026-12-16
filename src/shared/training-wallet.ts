import { activityPrices } from "./activity-prices";

export const trainingPlans = {
  STANDARD_MONTHLY: {
    name: "Standard",
    credits: 100,
    rupees: 1649,
    points: [
      "Choose your daily paper count. Each AI paper shows its credit cost before you prepare it.",
      "Unlimited custom tests from reviewed questions. Spend " + activityPrices.exam + " credits when you start a test.",
      "EVA, your personal study assistant, helps explain mistakes and plan your next session",
      "Level-based practice and revision",
      "Topic notes and study plans",
      "Performance analytics",
    ],
  },
  PRO_MONTHLY: {
    name: "Pro",
    credits: 500,
    rupees: 4999,
    points: [
      "Everything in Standard",
      "Four exam streak freezes a month",
      "Weekly report with a four-week trend",
    ],
  },
} as const;
export type TrainingPlan = keyof typeof trainingPlans;
export function isTrainingPlan(value: string): value is TrainingPlan {
  return value === "STANDARD_MONTHLY" || value === "PRO_MONTHLY";
}
export const packs = [
  { credits: 100, rupees: 1200 },
  { credits: 200, rupees: 2200 },
  { credits: 500, rupees: 5000 },
] as const;
export function packQuote(counts: readonly number[]) {
  if (
    counts.length !== packs.length ||
    counts.some((n) => !Number.isInteger(n) || n < 0 || n > 99)
  )
    throw new Error("Choose up to 99 of each pack.");
  return packs.reduce(
    (sum, pack, i) => ({
      credits: sum.credits + pack.credits * counts[i],
      rupees: sum.rupees + pack.rupees * counts[i],
    }),
    { credits: 0, rupees: 0 },
  );
}
