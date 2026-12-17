import { activityPrices } from "./activity-prices";
import { gameBundlePrice } from "./skill-catalogue";

export const planBenefits = {
  STANDARD_MONTHLY: [
    { icon: "spark", title: "EVA Focus", meta: "24/7 · 1 credit/reply", detail: "Ask a study question or get AI support." },
    { icon: "target", title: "Hybrid Assessment", meta: "", detail: "Start with a free personal check and exam diagnostic." },
    { icon: "layers", title: "TopRank Practice", meta: `From ${activityPrices.exam} credits`, detail: "Daily papers and custom tests using reviewed questions." },
    { icon: "pulse", title: "Brain Training Essentials", meta: "1 credit/play or retry", detail: "Brain Studio games and daily challenges." },
    { icon: "calendar", title: "Personal Study Planner", meta: "", detail: "Plan practice around your exams and revision time." },
    { icon: "chart", title: "Progress Tracking", meta: "Weekly reports", detail: "Track accuracy and practice in My Evolution." },
    { icon: "message", title: "AI Tutoring", meta: "1 credit/reply", detail: "Work through missed answers with EVA." },
    { icon: "flame", title: "Streak protection", meta: "2 freezes/month", detail: "Keep your training streak through a missed day." },
  ],
  PRO_MONTHLY: [
    { icon: "spark", title: "EVA Apex", meta: "24/7 · 1 credit/reply", detail: "Personalise EVA by exam, confidence and past attempts." },
    { icon: "target", title: "Elite Hybrid Assessment", meta: "", detail: "Use adaptive diagnostics and review your preparation strategy." },
    { icon: "layers", title: "Intensive TopRank Training", meta: `From ${activityPrices.exam} credits`, detail: "Prepare for each exam around your schedule and results." },
    { icon: "pulse", title: "Adaptive Brain Training", meta: `${gameBundlePrice} credits to unlock`, detail: "20 extra games require active Pro. Each play or retry costs 1 credit." },
    { icon: "calendar", title: "AI-Adaptive Training Plan", meta: "", detail: "Use your performance to guide weekly priorities." },
    { icon: "chart", title: "Advanced Performance Analytics", meta: "", detail: "Track marks, timing and subject gaps over four weeks." },
    { icon: "message", title: "Personal AI Coaching", meta: "1 credit/reply", detail: "Get help with each exam and missed question." },
    { icon: "volume", title: "Brain Audio", meta: `${activityPrices.audioMonth} credits/month`, detail: "One-month listening pass with active Pro." },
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
