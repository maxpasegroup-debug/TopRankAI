import { isTrainingPlan, packs, standardBundles, trainingPlans } from "./training-wallet";

type Params = Record<string, string | string[] | undefined>;

// Only catalog choices cross the sign-in boundary. Never accept a destination,
// customer, amount, checkout token or payment instruction from a deep link.
export function walletAfterLogin(params: Params): string | undefined {
  if (params.intent !== "wallet") return;
  const path = "/app/subscriptions";
  const {plan, months, credits, pack} = params;
  if (pack !== undefined) {
    if (plan !== undefined || months !== undefined || credits !== undefined ||
        !packs.some(p => String(p.credits) === pack)) return path;
    return path + "?pack=" + pack;
  }
  if (typeof plan !== "string" || !isTrainingPlan(plan) || (months !== "1" && months !== "12")) return path;
  const bundles = plan === "STANDARD_MONTHLY" ? standardBundles : [trainingPlans.PRO_MONTHLY];
  if (!bundles.some(b => String(b.credits) === credits)) return path;
  return path + "?plan=" + plan + "&credits=" + credits + "&months=" + months;
}
