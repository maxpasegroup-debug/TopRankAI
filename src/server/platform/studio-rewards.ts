import { randomBytes } from "node:crypto";
import { prisma } from "@/server/db";
import type { Prisma } from "@/generated/prisma/client";
import { studioPolicy } from "@/shared/studio-policy";

export async function memberInvite(userId: string) {
  return prisma.memberInvite.upsert({
    where: { userId },
    create: { userId, code: randomBytes(15).toString("base64url") },
    update: {},
  });
}

export function rewardPolicy() {
  const start = new Date(process.env.STUDIO_REWARDS_START_AT || "");
  return {
    ...studioPolicy.referrals,
    start,
    enabled:
      process.env.STUDIO_REWARDS_ENABLED === "true" &&
      Number.isFinite(+start) &&
      start <= new Date(),
  };
}

export function rewardEntry(
  grant: number,
  cycleEnd: Date,
  total: number,
  refunded: number,
  used: number,
  now: Date,
) {
  const earned =
    total > 0 ? Math.floor((grant * Math.max(0, total - refunded)) / total) : 0;
  const status =
    earned === 0 ? "Reversed" : now >= cycleEnd ? "Expired" : "Available";
  return {
    earned,
    end: cycleEnd,
    status,
    available: status === "Available" ? Math.max(0, earned - used) : 0,
    debt: Math.max(0, used - earned),
  };
}

type RewardRow = ReturnType<typeof rewardEntry> & {
  id: string;
  paid: Date;
  kind: "First subscription" | "Renewal";
};

export async function rewardsWallet(
  userId: string,
  db: Pick<Prisma.TransactionClient, "billingCharge" | "rewardUse"> = prisma,
  now = new Date(),
) {
  const policy = rewardPolicy();
  const rows: RewardRow[] = [];
  if (!policy.enabled) return { available: 0, rows, enabled: false };
  const [charges, uses] = await Promise.all([
    db.billingCharge.findMany({
      where: {
        cycleEnd: { not: null },
        paidAt: { gte: policy.start, lte: now },
        checkout: {
          product: { in: ["STANDARD_MONTHLY", "PRO_MONTHLY"] },
          planId: { not: null },
          user: { attributedInvite: { invite: { userId } } },
        },
      },
      orderBy: [{ paidAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        cycleEnd: true,
        paidAt: true,
        amountPaise: true,
        refundedPaise: true,
        checkout: { select: { userId: true } },
      },
    }),
    db.rewardUse.findMany({
      where: { userId },
      select: { chargeId: true, amount: true },
    }),
  ]);
  const used = new Map<string, number>();
  for (const debit of uses)
    used.set(debit.chargeId, (used.get(debit.chargeId) || 0) + debit.amount);
  const friends = new Set<string>(),
    cycles = new Set<string>();
  // A captured payment ID is unique in BillingCharge. One friend can earn at most one bonus per billed cycle.
  for (const charge of charges) {
    const friend = charge.checkout.userId;
    if (friend === userId || !charge.cycleEnd || charge.amountPaise <= 0)
      continue;
    const key = friend + "/" + charge.cycleEnd.toISOString();
    if (cycles.has(key)) continue;
    const first = !friends.has(friend);
    friends.add(friend);
    cycles.add(key);
    rows.push({
      ...rewardEntry(
        first ? policy.firstSubscription : policy.renewal,
        charge.cycleEnd,
        charge.amountPaise,
        charge.refundedPaise,
        used.get(charge.id) || 0,
        now,
      ),
      id: charge.id,
      paid: charge.paidAt,
      kind: first ? "First subscription" : "Renewal",
    });
  }
  return {
    available: Math.max(
      0,
      rows.reduce((sum, row) => sum + row.available - row.debt, 0),
    ),
    rows,
    enabled: true,
  };
}
