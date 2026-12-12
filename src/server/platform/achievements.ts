import { prisma } from "@/server/db";
import { computeStreak } from "./candidate";
import { mockMonthlyActive } from "@/shared/daily-workload";
import { notify } from "./notifications";

export type AchievementProgress = {
  code: string;
  title: string;
  description: string;
  icon: string;
  metric: string;
  threshold: number;
  xp: number;
  value: number;
  earned: boolean;
  earnedAt: Date | null;
};

export async function getAchievementProgress(userId: string) {
  const [definitions, awards, attempts, streak, perfectScores] = await Promise.all([
    prisma.achievementDefinition.findMany({ where: { active: true, metric: { in: ["TESTS_COMPLETED", "STREAK", "ACCURACY", "QUESTIONS_SOLVED", "PERFECT_SCORE"] } }, orderBy: [{ metric: "asc" }, { threshold: "asc" }] }),
    prisma.userAchievement.findMany({ where: { userId } }),
    prisma.examAttempt.aggregate({
      where: { userId, status: "SUBMITTED" },
      _count: { _all: true },
      _sum: { correctCount: true, incorrectCount: true },
    }),
    computeStreak(userId),
    prisma.examAttempt.count({ where: { userId, status: "SUBMITTED", incorrectCount: 0, unansweredCount: 0, correctCount: { gt: 0 } } }),
  ]);
  const correct = attempts._sum.correctCount ?? 0;
  const incorrect = attempts._sum.incorrectCount ?? 0;
  const accuracy = correct + incorrect ? Math.round((correct / (correct + incorrect)) * 1000) / 10 : 0;
  const metrics: Record<string, number> = {
    TESTS_COMPLETED: attempts._count._all,
    STREAK: streak,
    ACCURACY: accuracy,
    QUESTIONS_SOLVED: correct + incorrect,
    PERFECT_SCORE: perfectScores,
  };
  const awardByCode = new Map(awards.map((award) => [award.achievementId, award]));
  const items: AchievementProgress[] = definitions.map((definition) => {
    const award = awardByCode.get(definition.id);
    return {
      code: definition.code,
      title: definition.title,
      description: definition.description,
      icon: definition.icon,
      metric: definition.metric,
      threshold: definition.threshold,
      xp: definition.xp,
      value: metrics[definition.metric] ?? 0,
      earned: Boolean(award),
      earnedAt: award?.earnedAt ?? null,
    };
  });
  return { items, metrics, totalXp: awards.reduce((sum, award) => sum + (definitions.find((definition) => definition.id === award.achievementId)?.xp ?? 0), 0) };
}

export async function evaluateAchievements(userId: string) {
  const progress = await getAchievementProgress(userId);
  const newlyEarned: AchievementProgress[] = [];
  for (const item of progress.items) {
    if (item.earned || item.value < item.threshold) continue;
    const definition = await prisma.achievementDefinition.findUnique({ where: { code: item.code } });
    if (!definition) continue;
    try {
      await prisma.userAchievement.create({
        data: { userId, achievementId: definition.id, progress: item.value },
      });
      await notify(userId, "ACHIEVEMENT", `Achievement unlocked: ${definition.title}`, `${definition.description} You earned ${definition.xp} XP.`, "/app/achievements");
      newlyEarned.push({ ...item, earned: true, earnedAt: new Date() });
    } catch {
      // Another request may have awarded it first; the unique constraint protects us.
    }
  }
  return newlyEarned;
}

type Membership = { plan: string; start: Date; end: Date | null };

export function membershipBadges(periods: Membership[], papers: Date[]) {
  const sorted = [...periods].sort((a, b) => +a.start - +b.start);
  const pro = sorted.filter(p => p.plan === "PRO_MONTHLY");
  const standard = sorted.find(p => p.plan === "STANDARD_MONTHLY");
  const upgrade = standard && pro.find(p => p.start > standard.start);
  // Count a paper once even if a renewal and the current subscription overlap.
  const proPapers = papers.filter(d => pro.some(p => p.start <= d && (!p.end || d < p.end)));
  return [
    { title: "Member", icon: "star", description: "Activate a Standard or Pro subscription.", date: sorted[0]?.start },
    { title: "Going Pro", icon: "crown", description: "Activate Pro, either directly or by upgrading.", date: pro[0]?.start },
    { title: "Level up", icon: "spark", description: "Move from Standard to Pro.", date: upgrade?.start },
    { title: "Pro debut", icon: "flag", description: "Submit your first paper while Pro is active.", date: proPapers[0], progress: proPapers.length + " submitted" },
    { title: "Pro ten", icon: "trophy", description: "Submit ten papers while Pro is active.", date: proPapers[9], progress: proPapers.length + " of 10 papers" },
  ].map(b => ({ ...b, code: b.title, proOnly: b.title !== "Member", earnedAt: b.date?.toISOString() ?? null }));
}

// Account-wide achievements use subscription and charge dates, including previous
// paid cycles. Opening the page must never create a new award or notify a user.
export async function getMembershipBadges(userId: string) {
  const [sub, charges, submissions] = await Promise.all([
    prisma.subscription.findUnique({ where: { userId }, select: { plan: true, status: true, startsAt: true, endsAt: true } }),
    prisma.billingCharge.findMany({
      where: { checkout: { userId, product: { in: ["STANDARD_MONTHLY", "PRO_MONTHLY"] } } },
      select: { paidAt: true, amountPaise: true, refundedPaise: true, cycleEnd: true, checkout: { select: { product: true } } },
    }),
    prisma.examAttempt.findMany({ where: { userId, status: "SUBMITTED", submittedAt: { not: null } }, orderBy: { submittedAt: "asc" }, select: { submittedAt: true } }),
  ]);
  const periods: Membership[] = charges.filter(c => c.refundedPaise < c.amountPaise && c.cycleEnd)
    .map(c => ({ plan: c.checkout.product, start: c.paidAt, end: c.cycleEnd }));
  if (sub && mockMonthlyActive(sub) && ["STANDARD_MONTHLY", "PRO_MONTHLY"].includes(sub.plan)) {
    periods.push({ plan: sub.plan, start: sub.startsAt, end: sub.endsAt });
  }
  return membershipBadges(periods, submissions.flatMap(s => s.submittedAt ? [s.submittedAt] : []));
}
