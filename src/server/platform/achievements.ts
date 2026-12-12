import { prisma } from "@/server/db";
import { computeStreak } from "./candidate";
import { mockMonthlyActive } from "@/shared/daily-workload";
import { logger } from "@/server/logger";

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
      const earned = await prisma.$transaction(async tx => {
        const result = await tx.userAchievement.createMany({
          data: [{ userId, achievementId: definition.id, progress: item.value }], skipDuplicates: true,
        });
        if (!result.count) return false;
        await tx.notification.create({ data: {
          userId, type:"ACHIEVEMENT", title: "Achievement unlocked · " + definition.title,
          body: definition.description + (definition.xp ? " You earned " + definition.xp + " XP." : ""),
          href: "/app/achievements",
        } });
        return true;
      });
      if (earned) newlyEarned.push({ ...item, earned: true, earnedAt: new Date() });
    } catch {
      logger.warn("Unable to award a training badge");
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

// These badges use dated records, so an existing learner sees the original
// milestone date. Redos never create attempts and cannot advance the counts.
export function activityBadges(papers: {submittedAt: Date | null; correctCount: number}[], games: Date[], rankings: Date[]) {
  function track(unit: string, icon: string, goals: [number, string][], events: {date:Date; count:number}[]) {
    let value = 0;
    const timeline = events.map(event => ({date: event.date, total: value += event.count}));
    return goals.map(([target, title]) => {
      const earnedAt = timeline.find(step => step.total >= target)?.date.toISOString() ?? null;
      const label = target === 1 ? unit : unit + "s";
      return {
        title, code: icon + "-" + target, icon, earnedAt, proOnly: false, target, value,
        description: icon === "target" ? "Answer " + target + " questions correctly across your scored exams."
          : (icon === "pulse" ? "Complete " : "Submit ") + target + " " + label + ".",
        progress: value + " of " + target + " " + label,
        remaining: (target-value) + " more " + unit + (target-value === 1 ? "" : "s"),
      };
    });
  }
  return [
    ...track("correct answer", "target", [[25,"On target"],[100,"Century"],[500,"Five hundred"],[1000,"Four figures"]],
      papers.flatMap(p => p.submittedAt ? [{date:p.submittedAt,count:p.correctCount}] : [])),
    ...track("Brain Studio game", "pulse", [[1,"First solve"],[5,"In the zone"],[25,"Puzzle regular"],[50,"Puzzle pro"]],
      games.map(date => ({date,count:1}))),
    ...track("Ranking Test", "trophy", [[1,"On the board"],[4,"Four finishes"],[12,"Seasoned competitor"]],
      rankings.map(date => ({date,count:1}))),
  ];
}

export async function getActivityBadges(userId: string) {
  const [papers, games, rankings] = await Promise.all([
    prisma.examAttempt.findMany({ where:{userId,status:"SUBMITTED"}, orderBy:{submittedAt:"asc"}, select:{submittedAt:true,correctCount:true} }),
    prisma.brainGameResult.findMany({ where:{userId}, orderBy:{solvedAt:"asc"}, select:{solvedAt:true} }),
    prisma.weeklyRankEntry.findMany({ where:{userId}, orderBy:{submittedAt:"asc"}, select:{submittedAt:true} }),
  ]);
  return activityBadges(papers, games.map(g => g.solvedAt), rankings.map(r => r.submittedAt));
}
