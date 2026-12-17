
export const planBenefits = {
  STANDARD_MONTHLY: [
    { icon: "spark", title: "EVA Focus", detail: "Ask a study question or get AI support." },
    { icon: "target", title: "Hybrid Assessment", detail: "Explore 12 dimensions with a monthly reassessment." },
    { icon: "layers", title: "TopRank Practice", detail: "Daily papers and custom tests using reviewed questions." },
    { icon: "pulse", title: "Brain Training Essentials", detail: "Brain Studio games and daily challenges." },
    { icon: "calendar", title: "Personal Study Planner", detail: "Plan practice around your exams and revision time." },
    { icon: "chart", title: "Progress Tracking", detail: "Track accuracy and practice in My Evolution." },
    { icon: "message", title: "AI Tutoring", detail: "Work through missed answers with EVA." },
    { icon: "flame", title: "Streak protection", detail: "Keep your training streak through a missed day." },
  ],
  PRO_MONTHLY: [
    { icon: "spark", title: "EVA Apex", detail: "Review pace and recurring errors across your last six papers." },
    { icon: "target", title: "Elite Hybrid Assessment", detail: "Track 18 dimensions with adaptive diagnostics every 15 days." },
    { icon: "layers", title: "Intensive TopRank Training", detail: "Prepare for each exam around your schedule and results." },
    { icon: "pulse", title: "Adaptive Brain Training", detail: "20 exclusive games with plays and retries included." },
    { icon: "calendar", title: "AI-Adaptive Training Plan", detail: "Use your performance to guide weekly priorities." },
    { icon: "chart", title: "Advanced Performance Analytics", detail: "Track marks, timing and subject gaps over four weeks." },
    { icon: "message", title: "Personal AI Coaching", detail: "Get a timed exercise and a follow-up tailored to your results." },
    { icon: "volume", title: "Brain Audio", detail: "Full access to guided recordings with active Pro." },
  ],
} as const;

export const trainingPlans = {
  STANDARD_MONTHLY: {
    name: "Standard",
    credits: 100,
    rupees: 1649,
    points: planBenefits.STANDARD_MONTHLY.map(({ title, detail }) => [title, detail].filter(Boolean).join(" · ")),
  },
  PRO_MONTHLY: {
    name: "Pro",
    credits: 750,
    rupees: 14999,
    points: ["Everything in Standard", ...planBenefits.PRO_MONTHLY.map(({ title, detail }) => [title, detail].filter(Boolean).join(" · "))],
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
