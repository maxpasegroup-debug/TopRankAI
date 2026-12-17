import { adminPeriods } from "@/shared/report-periods";
import { cache } from "react";
import { prisma } from "@/server/db";
import { isPaid, planForSubscription } from "@/shared/plans";
import { localDateKey } from "@/server/platform/utils";
export const money = (paise: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);
export const dayLabel = (date: Date) =>
  date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
export function rangeFor(days: string | undefined) {
  const count = Number(adminPeriods.find(period => period.value === days)?.value ?? 30);
  const end = new Date(localDateKey(new Date()) + "T00:00:00+05:30");
  return {
    days: count,
    from: new Date(+end - (count - 1) * 86400000),
    until: new Date(+end + 86400000),
  };
}
export const memberSummary = cache(async () => {
  const now = new Date(),
    [total, rows] = await Promise.all([
      prisma.user.count({
        where: {
          role: { in: ["STUDENT", "CANDIDATE"] },
          status: { not: "DELETED" },
        },
      }),
      prisma.subscription.findMany({
        where: {
          status: "ACTIVE",
          endsAt: { gt: now },
          user: {
            status: { not: "DELETED" },
            role: { in: ["STUDENT", "CANDIDATE"] },
          },
        },
        select: { plan: true, status: true, endsAt: true, features: true },
      }),
    ]);
  const byPlan: Record<string, number> = { Standard: 0, Pro: 0 };
  let paid = 0,
    complimentary = 0;
  for (const s of rows) {
    const tier = planForSubscription(s, now);
    if (!isPaid(tier)) continue;
    byPlan[tier.name] = (byPlan[tier.name] ?? 0) + 1;
    paid++;
    if (
      s.features &&
      typeof s.features === "object" &&
      !Array.isArray(s.features) &&
      s.features.complimentary
    )
      complimentary++;
  }
  return { total, byPlan, paid, free: total - paid, complimentary };
});
export async function financeTotals(from: Date, until: Date) {
  const [charges, costs] = await Promise.all([
    prisma.billingCharge.aggregate({
      where: { paidAt: { gte: from, lt: until } },
      _sum: { amountPaise: true, refundedPaise: true },
      _count: true,
    }),
    prisma.operatingExpense.aggregate({
      where: {
        incurredOn: {
          gte: new Date(localDateKey(from) + "T00:00Z"),
          lt: new Date(localDateKey(until) + "T00:00Z"),
        },
      },
      _sum: { amountPaise: true },
      _count: true,
    }),
  ]);
  const gross = charges._sum.amountPaise ?? 0,
    refunds = charges._sum.refundedPaise ?? 0,
    cost = costs._sum.amountPaise ?? 0;
  return {
    gross,
    refunds,
    net: gross - refunds,
    cost,
    costCount: costs._count,
    estimated: gross - refunds - cost,
    charges: charges._count,
  };
}
