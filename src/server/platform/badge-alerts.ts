import { createHash } from "node:crypto";
import { prisma } from "@/server/db";
import { getActivityBadges, getMembershipBadges } from "./achievements";
import { logger } from "@/server/logger";

type Badge = { earnedAt: string | null; code: string; title: string; description: string };

export function badgeNotices(userId: string, dates: Set<string>, badges: Badge[]) {
  return badges.filter(b => b.earnedAt && dates.has(b.earnedAt)).map(b => ({
    id: "badge-" + createHash("sha256").update(JSON.stringify([userId,b.code])).digest("hex"),
    type: "ACHIEVEMENT" as const, userId, title: "Achievement unlocked · " + b.title,
    body: b.description, href: "/app/achievements",
  }));
}

export async function deliverBadgeAlerts() {
  // Lease work so a failed delivery can be retried without double-awarding.
  const jobs = await prisma.$queryRaw<{ id: bigint; userId: string; eventAt: Date }[]>`
    UPDATE "BadgeCheck" SET "dueAt" = CURRENT_TIMESTAMP + interval '1 minute'
    WHERE id IN (SELECT id FROM "BadgeCheck" WHERE "dueAt" <= CURRENT_TIMESTAMP
      ORDER BY "dueAt" LIMIT 24 FOR UPDATE SKIP LOCKED)
    RETURNING id, "userId", "eventAt"`;
  for (const userId of new Set(jobs.map(j => j.userId))) {
    try {
      const work = jobs.filter(j => j.userId === userId);
      const dates = new Set(work.map(j => j.eventAt.toISOString()));
      const badges = await Promise.all([getActivityBadges(userId),getMembershipBadges(userId)]);
      const data = badgeNotices(userId, dates, badges.flat());
      await prisma.$transaction(async tx => {
        if (data.length) await tx.notification.createMany({data, skipDuplicates:true});
        await tx.badgeCheck.deleteMany({where:{id:{in:work.map(j => j.id)}}});
      });
    } catch { logger.warn("Badge notification deferred"); }
  }
}
