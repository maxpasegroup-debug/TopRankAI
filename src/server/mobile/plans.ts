import { packs, standardBundles, trainingPlans, planBenefits, membershipQuote, type TrainingPlan } from "@/shared/training-wallet";
import { prisma } from "../db";
import { balance, featureObject } from "../platform/training-wallet";
import { checkoutOptions } from "../platform/checkout-options";

export async function mobilePlans(userId: string) {
  const [subscription, {subscriptions, mode, audioPublished}] = await Promise.all([
    prisma.subscription.findUnique({ where: {userId} }), checkoutOptions(userId),
  ]);
  const active = balance(subscription).current ? subscription?.plan : null;
  const features = featureObject(subscription?.features);
  const mandate = subscriptions.find(s => s.state === "active" && s.plan === active);
  const next = subscriptions.find(s => s.state === "authenticated" && s.switchDate);
  const standard = standardBundles.find(b => b.credits === (mandate?.credits ?? features.monthlyAllowance)) ?? standardBundles[0];
  const offers = (Object.keys(trainingPlans) as TrainingPlan[])
    .filter(plan => active !== "PRO_MONTHLY" || active === plan)
    .map(plan => ({
      plan, name: trainingPlans[plan].name,
      benefits: planBenefits[plan].filter(b => b.icon !== "volume" || audioPublished).map(b => b.title),
      bundles: (plan === "STANDARD_MONTHLY" ? standardBundles : [trainingPlans.PRO_MONTHLY]).map(({ credits }) =>
        ({ credits, monthly: membershipQuote(plan, credits, 1).rupees, annual: membershipQuote(plan, credits, 12).rupees })),
    }));
  return {
    active, offers, packs: active ? packs : [],
    annual: !!active && (mandate?.months === 12 || typeof features.annualAnchor === "string"),
    allowance: active === "PRO_MONTHLY" ? trainingPlans.PRO_MONTHLY.credits : standard.credits,
    scheduled: next?.switchDate, enabled: mode !== "closed",
  };
}
