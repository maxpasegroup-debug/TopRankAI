import { activityPrices } from "./activity-prices";
import { gameBundlePrice } from "./skill-catalogue";

const support = {
  icon: "headphones",
  title: "24/7 EVA AI support",
  detail: `Ask EVA anytime for ${activityPrices.eva} credit per AI reply. Send screenshots to the team and get their replies in chat for free.`,
} as const;

export const planBenefits = {
  STANDARD_MONTHLY: [
    { icon: "calendar", title: "Daily AI papers", detail: "Choose your schedule and paper count. See the credit cost before you start." },
    { icon: "layers", title: "Unlimited custom tests", detail: "Build a test from reviewed questions for " + activityPrices.exam + " credits per test." },
    { icon: "target", title: "Free assessments", detail: "Check your starting level and find topics to practise for each exam." },
    { icon: "message", title: "Ask EVA about your mistakes", detail: "Type or dictate a study question and ask follow-ups in the same chat." },
    { icon: "pulse", title: "Brain Studio", detail: "Play 16 daily games and an extra challenge. Each round or retry costs one credit." },
    { icon: "book", title: "Revision and progress", detail: "Create topic notes and study plans. Compare your marks and accuracy with last week." },
    support,
  ],
  PRO_MONTHLY: [
    { icon: "spark", title: "Personalised EVA AI coaching", detail: "Get a next step for each exam based on your target date, confidence, past attempts and recent scores." },
    { icon: "target", title: "From assessment to practice", detail: "Find weak topics with a free assessment. Ask EVA to explain a missed question and plan your revision." },
    { icon: "pulse", title: "Brain Studio collection", detail: `Unlock 20 extra games for ${gameBundlePrice} credits once. Train memory and logic for ${activityPrices.game} credit per round or retry while Pro is active.` },
    { icon: "volume", title: "Brain Audio Library", detail: `Guided focus and memory sessions. An optional one-month listening pass costs ${activityPrices.audioMonth} credits and requires active Pro.` },
    { icon: "chart", title: "Four-week accuracy trend", detail: "Track progress across four weeks in your weekly report. See marks, time spent and subject gaps for each exam." },
    { icon: "flame", title: "Four streak freezes a month", detail: "Protect your exam streak when you miss a day. Standard includes two freezes a month." },
    { icon: "book", title: "Everything in Standard", detail: "Prepare AI papers, build custom tests, dictate follow-up questions and bring short text notes into study chat." },
    support,
  ],
} as const;

export const trainingPlans = {
  STANDARD_MONTHLY: {
    name: "Standard",
    credits: 100,
    rupees: 1649,
    points: planBenefits.STANDARD_MONTHLY.map(({ title, detail }) => title + " — " + detail),
  },
  PRO_MONTHLY: {
    name: "Pro",
    credits: 750,
    rupees: 14999,
    points: planBenefits.PRO_MONTHLY.map(({ title, detail }) => title + " — " + detail),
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
