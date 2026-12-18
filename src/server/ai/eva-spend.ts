import { randomUUID } from "node:crypto";
import type { Prisma, Subscription } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import {
  allowanceEnd,
  balance,
  lockAccount,
} from "@/server/platform/training-wallet";
import { rewardsWallet } from "@/server/platform/studio-rewards";
import {
  advanced,
  defaults,
  economy,
  headroom,
  limits,
  maximumCost,
  MICRO,
  policyEvent,
  policySchema,
  tokenCost,
  type Bucket,
  type Tokens,
} from "./eva-policy";

export class BudgetError extends Error {}
export async function currentPolicy(db: Prisma.TransactionClient = prisma) {
  const entry = await db.auditEvent.findFirst({
    where: { entity: policyEvent, entityId: "global", action: "SET" },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  return entry ? policySchema.parse(JSON.parse(entry.detail!)) : defaults;
}
export function cycle(sub: Subscription | null) {
  return sub && balance(sub).current
    ? allowanceEnd(sub)!.toISOString()
    : "inactive";
}
export async function fairUse(userId: string) {
  const sub = await prisma.subscription.findUnique({ where: { userId } });
  if (!sub || !balance(sub).current) return null;
  const period = cycle(sub);
  const [policy, rows] = await Promise.all([
    currentPolicy(),
    prisma.aiSpend.aggregate({
      where: { userId, period, bucket: "chat" },
      _sum: { committed: true },
      _count: { _all: true },
    }),
  ]);
  const l = limits(policy, sub.plan === "PRO_MONTHLY");
  const used = Math.max(
    (rows._sum.committed ?? 0) / (l.chat * MICRO || 1),
    rows._count._all / (l.replies || 1),
  );
  return {
    percent:
      l.replies && l.chat && policy.routing !== "paused"
        ? Math.max(0, Math.floor(100 - 100 * used))
        : 0,
    reset: new Date(period).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      timeZone: "Asia/Kolkata",
    }),
  };
}
export type Scope = {
  userId: string;
  requestKey: string;
  operation: string;
  category: "chat" | "assessment" | "training";
  credits?: number;
};
export type Meter = Scope & {
  provider: string;
  model: string;
  payload: string;
  output: number;
};

export async function purchasedAllowance(tx:Prisma.TransactionClient,userId:string){
    const purchases = await tx.billingCharge.findMany({
      where: { checkout: { userId, product: "TOPUP" } },
      select: {
        amountPaise: true,
        refundedPaise: true,
        checkout: { select: { credits: true } },
      },
    });
    const funded = purchases.reduce(
      (sum, p) =>
        sum +
        (p.amountPaise > 0
          ? Math.floor(
              (p.checkout.credits *
                Math.max(0, p.amountPaise - p.refundedPaise)) /
                p.amountPaise,
            )
          : 0),
      0,
    );
    return funded;
}

// Subscription credits, then referrals, then extras, exactly as chargeActivity.
// An AI activity must fit a single verified funding source. Never combine two allowances to bypass a cap.
async function funding(
  tx: Prisma.TransactionClient,
  userId: string,
  sub: Subscription | null,
  credits: number,
) {
  const wallet = balance(sub);
  if (wallet.monthly >= credits) return { bucket: "training" as const, cap: 0 };
  const earned = await rewardsWallet(userId, tx);
  if (!wallet.monthly && earned.available >= credits)
    return {
      bucket: "referral" as const,
      cap: earned.rows.reduce((n, r) => n + r.earned, 0),
    };
  if (!wallet.monthly && !earned.available && wallet.extra >= credits) {
    const funded = await purchasedAllowance(tx,userId);
    if (funded >= credits) return { bucket: "topup" as const, cap: funded };
    if (sub?.loginBonusAt) return { bucket: "promotion" as const, cap: 10 };
  }
  throw new BudgetError(
    "There are not enough credits in one funding source. No credits were spent.",
  );
}
export async function reserveSpend(call: Meter) {
  if(call.provider!=="anthropic" || ![economy,advanced].includes(call.model)) throw new BudgetError("Unpriced route");
  return prisma.$transaction(async (tx) => {
    await lockAccount(tx, call.userId);
    const sub = await tx.subscription.findUnique({
      where: { userId: call.userId },
    });
    const paid = balance(sub).current,
      pro = paid && sub?.plan === "PRO_MONTHLY";
    const policy = await currentPolicy(tx);
    if (policy.routing === "paused" || (!paid && call.category !== "training"))
      throw new BudgetError(
        "Included AI needs an active subscription and an available allowance.",
      );
    if (
      (call.model === advanced &&
        call.category === "training" &&
        policy.routing !== "adaptive") ||
      (call.category === "chat" && call.model !== economy)
    )
      throw new BudgetError("This route is unavailable.");
    const credits = call.credits ?? 0;
    if (call.category === "training" && ![1, 2, 3].includes(credits))
      throw new BudgetError("Unconfirmed training");
    const source =
      call.category === "training"
        ? await funding(tx, call.userId, sub, credits)
        : { bucket: call.category, cap: 0 };
    const bucket: Bucket = source.bucket;
    const period = source.cap ? "lifetime" : cycle(sub);
    const groups = await tx.aiSpend.groupBy({
      by: ["bucket"],
      where: { userId: call.userId, period },
      _sum: { committed: true },
      _count: { _all: true },
    });
    const rows = groups.map((g) => ({
      bucket: g.bucket,
      committed: g._sum.committed ?? 0,
      requests: g._count._all,
    }));
    const reserved = maximumCost(
      call.model,
      call.payload,
      call.output,
      policy.fx,
    );
    const perCredit = bucket === "training" ? limits(policy, pro).perCredit : 1;
    if (credits && reserved > credits * perCredit * MICRO)
      throw new BudgetError(
        "This activity exceeds its cost limit. No credits were spent.",
      );
    if (headroom(rows, bucket, policy, pro, source.cap) < reserved)
      throw new BudgetError(
        bucket === "chat"
          ? "This request exceeds your remaining conversation allowance. Try a shorter question or wait for renewal. Training credits stay untouched."
          : "There isn’t enough allowance for this request. No credits were spent.",
      );
    return tx.aiSpend.create({
      data: {
        userId: call.userId,
        period,
        tier: pro ? "Pro" : paid ? "Standard" : "Free",
        bucket,
        operation: call.operation,
        requestKey: call.requestKey,
        provider: call.provider,
        model: call.model,
        reserved,
        committed: reserved,
        fx: policy.fx,
      },
    });
  });
}
export type Hold = Awaited<ReturnType<typeof reserveSpend>>;
// Call under the wallet lock, before committing a delivered training activity.
export async function checkFunding(
  tx: Prisma.TransactionClient,
  userId: string,
  requestKey: string,
  credits: number,
) {
  const row = await tx.aiSpend.findUniqueOrThrow({
    where: { userId_requestKey: { userId, requestKey } },
  });
  const sub = await tx.subscription.findUnique({ where: { userId } });
  const source = await funding(tx, userId, sub, credits);
  if (
    row.status !== "SETTLED" ||
    row.bucket !== source.bucket ||
    (!source.cap && row.period !== cycle(sub))
  )
    throw new BudgetError("Your allowance changed. No credits were spent.");
}
export async function settleSpend(
  hold: Hold,
  usage: Tokens | undefined,
  success: boolean,
) {
  // A timeout or a partial stream is not evidence that the provider billed zero.
  let actual: number | undefined;
  if (usage) {
    try {
      actual = tokenCost(hold.model, usage, hold.fx);
      if (hold.operation === "official_syllabus_lookup" || hold.operation === "official_paper_format")
        actual += 10000 * hold.fx;
    } catch {
      usage = undefined;
    }
  }
  const status =
    actual === undefined
      ? "UNKNOWN"
      : actual > hold.reserved
        ? "OVERRUN"
        : success
          ? "SETTLED"
          : "FAILED";
  await prisma.aiSpend.updateMany({
    where: { id: hold.id, status: "HELD" },
    data: {
      status,
      actual,
      committed: actual ?? hold.reserved,
      settledAt: new Date(),
      input: usage?.input,
      output: usage?.output,
      cacheRead: usage?.cached,
      cacheWrite: usage?.written ?? 0,
    },
  });
  if (success && status !== "SETTLED")
    throw new BudgetError("Usage couldn’t be verified. No credits were spent.");
}
export function structuredScope(
  operation: string,
  userId?: string | null,
  key?: string,
): Scope {
  if (!userId)
    throw new BudgetError("Background generation requires a funded scope");
  const base = { operation, userId, requestKey: key ?? randomUUID() };
  if (operation === "eva_support_reply" && key)
    return { ...base, category: "chat" };
  if (["assessment_coaching", "assessment_strategy"].includes(operation))
    return { ...base, category: "assessment" };
  if (["study_notes", "study_plan"].includes(operation) && key)
    return { ...base, category: "training", credits: 1 };
  throw new BudgetError("No approved budget for this operation");
}
