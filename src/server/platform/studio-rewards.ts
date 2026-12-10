import { randomBytes } from "node:crypto";
import { prisma } from "@/server/db";
import type { Prisma } from "@/generated/prisma/client";
import { monthsAfter, studioPolicy } from "@/shared/studio-policy";

export async function memberInvite(userId: string) {
  return prisma.memberInvite.upsert({
    where: { userId },
    create: { userId, code: randomBytes(15).toString("base64url") },
    update: {},
  });
}
const DAY = 86400000;
export function rewardPolicy() {
  const base = studioPolicy.referrals,
    start = new Date(process.env.STUDIO_REWARDS_START_AT || "");
  function number(name: string, fallback: number, min: number, max: number) {
    const value = process.env[name];
    if (!value) return fallback;
    const n = Number(value);
    return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
  }
  return {
    enabled:
      process.env.STUDIO_REWARDS_ENABLED === "true" &&
      Number.isFinite(+start) &&
      start <= new Date(),
    start,
    percentage: number("STUDIO_REWARD_PERCENT", base.percentage, 1, 100),
    months: number("STUDIO_REWARD_MONTHS", base.months, 1, 36),
    validDays: number("STUDIO_REWARD_VALID_DAYS", base.validDays, 1, 730),
    refundDays: number("STUDIO_REWARD_HOLD_DAYS", base.refundDays, 1, 180),
  };
}
export function rewardEntry(
  paid: Date,
  first: Date,
  credits: number,
  total: number,
  refunded: number,
  used: number,
  now: Date,
  policy: ReturnType<typeof rewardPolicy>,
) {
  if (
    paid < policy.start ||
    paid >= monthsAfter(first, policy.months) ||
    total <= 0 ||
    credits <= 0
  )
    return null;
  const release = new Date(+paid + policy.refundDays * DAY),
    end = new Date(+release + policy.validDays * DAY);
  const earned = Math.floor(
    (((credits * Math.max(0, total - refunded)) / total) * policy.percentage) /
      100,
  );
  const status =
    refunded >= total
      ? "Reversed"
      : now < release
        ? "Pending"
        : now >= end
          ? "Expired"
          : "Available";
  return {
    earned,
    release,
    end,
    status,
    available: status === "Available" ? Math.max(0, earned - used) : 0,
    pending: status === "Pending" ? earned : 0,
    debt: Math.max(0, used - earned),
  };
}
export async function rewardsWallet(
  userId: string,
  db: Pick<Prisma.TransactionClient, "billingCharge" | "rewardUse"> = prisma,
  now = new Date(),
) {
  const policy = rewardPolicy();
  if (!policy.enabled)
    return {
      available: 0,
      pending: 0,
      rows: [] as RewardRow[],
      enabled: false,
    };
  // BillingCharge is keyed by the verified provider payment ID. Free grants and wallet debits never enter it.
  const [charges, uses] = await Promise.all([
    db.billingCharge.findMany({
      where: {
        checkout: { user: { attributedInvite: { invite: { userId } } } },
      },
      orderBy: [{ paidAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        paidAt: true,
        amountPaise: true,
        refundedPaise: true,
        checkout: { select: { userId: true, credits: true } },
      },
    }),
    db.rewardUse.findMany({ where: { userId } }),
  ]);
  const first = new Map<string, Date>(),
    rows: RewardRow[] = [];
  for (const c of charges) {
    if (
      c.checkout.userId === userId ||
      c.checkout.credits <= 0 ||
      c.amountPaise <= 0 ||
      c.paidAt < policy.start
    )
      continue;
    const since = first.get(c.checkout.userId) ?? c.paidAt;
    first.set(c.checkout.userId, since);
    const entry = rewardEntry(
      c.paidAt,
      since,
      c.checkout.credits,
      c.amountPaise,
      c.refundedPaise,
      uses.filter((u) => u.chargeId === c.id).reduce((a, u) => a + u.amount, 0),
      now,
      policy,
    );
    if (entry) rows.push({ ...entry, id: c.id, paid: c.paidAt });
  }
  return {
    enabled: true,
    available: Math.max(
      0,
      rows.reduce((a, r) => a + r.available - r.debt, 0),
    ),
    pending: rows.reduce((a, r) => a + r.pending, 0),
    rows,
  };
}
type RewardRow = NonNullable<ReturnType<typeof rewardEntry>> & {
  id: string;
  paid: Date;
};
