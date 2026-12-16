import { activityPrices } from "./activity-prices";
import { gameBundlePrice } from "./skill-catalogue";

export const planBenefits = {
  STANDARD_MONTHLY: [
    { icon: "calendar", title: "Daily AI papers", meta: `From ${activityPrices.exam} credits`, detail: "Choose your exam schedule and see the credit cost before you start." },
    { icon: "layers", title: "Unlimited custom tests", meta: `${activityPrices.exam} credits each`, detail: "Build a test from reviewed questions." },
    { icon: "target", title: "Assessments & study plans", meta: "", detail: "Find weak topics with a free assessment and plan your revision." },
    { icon: "headphones", title: "24/7 EVA AI support", meta: `${activityPrices.eva} credit/reply`, detail: "Ask questions, use voice input or send screenshots to the team." },
    { icon: "pulse", title: "16 Brain Studio games", meta: `${activityPrices.game} credit/play or retry`, detail: "Play daily games and an extra challenge." },
    { icon: "flame", title: "2 streak freezes per month", meta: "", detail: "Protect your streak if you miss a day." },
  ],
  PRO_MONTHLY: [
    { icon: "spark", title: "Personal EVA coach", meta: "For each exam", detail: "Shape practice around your target dates, confidence, past attempts and scores." },
    { icon: "target", title: "Assessment-based practice", meta: "", detail: "Use your assessment results to guide practice and ask EVA about mistakes." },
    { icon: "pulse", title: "20 extra brain games", meta: `${gameBundlePrice} credits to unlock`, detail: `Requires Pro. Each play or retry costs ${activityPrices.game} credit.` },
    { icon: "volume", title: "Brain Audio", meta: `${activityPrices.audioMonth} credits/month`, detail: "A one-month listening pass for guided focus and memory sessions requires active Pro." },
    { icon: "chart", title: "Weekly reports", meta: "4-week trends", detail: "Track marks, time spent and subject gaps across four weeks." },
    { icon: "flame", title: "4 streak freezes per month", meta: "", detail: "Protect your streak if you miss a day." },
  ],
} as const;

export const trainingPlans = {
  STANDARD_MONTHLY: {
    name: "Standard",
    credits: 100,
    rupees: 1649,
    points: planBenefits.STANDARD_MONTHLY.map(({ title, meta, detail }) => [title, meta, detail].filter(Boolean).join(" · ")),
  },
  PRO_MONTHLY: {
    name: "Pro",
    credits: 750,
    rupees: 14999,
    points: ["Everything in Standard", ...planBenefits.PRO_MONTHLY.map(({ title, meta, detail }) => [title, meta, detail].filter(Boolean).join(" · "))],
  },
} as const;
export type TrainingPlan = keyof typeof trainingPlans;
export function isTrainingPlan(value: string): value is TrainingPlan {
  return value === "STANDARD_MONTHLY" || value === "PRO_MONTHLY";
}
export type BillingMonths = 1 | 12;
export const standardBundles = [
  {credits: 100, rupees: 1649}, {credits: 275, rupees: 4399},
  {credits: 550, rupees: 8359}, {credits: 1150, rupees: 16559}, {credits: 3000, rupees: 41259},
] as const;
export function membershipQuote(plan: TrainingPlan, credits: number = trainingPlans[plan].credits, months: BillingMonths = 1) {
  const bundle = plan === "STANDARD_MONTHLY" ? standardBundles.find(b => b.credits === credits) : trainingPlans.PRO_MONTHLY;
  if (!bundle || bundle.credits !== credits || (months !== 1 && months !== 12)) throw new Error("Choose an available credit bundle.");
  return {credits, rupees: bundle.rupees * (months === 12 ? 10 : 1), monthlyPrice: bundle.rupees, months};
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
