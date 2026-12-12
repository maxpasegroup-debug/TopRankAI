import { cache } from "react";
import { prisma } from "@/server/db";
import { RANKING_SIZE, rankingStart, sundayWindow, type MarkedWeeklyQuestion } from "@/shared/sunday-exam";

export const availableWeeklyPaper = cache(async (day: string) => {
  if (day !== sundayWindow().latest) return null;
  const paper = await prisma.weeklyRankPaper.findUnique({ where: { day } });
  return paper && paper.createdAt >= rankingStart(day) && Array.isArray(paper.questions) &&
    paper.questions.length === RANKING_SIZE ? paper : null;
});

// Only the background worker publishes the shared paper. Viewing a page
// never builds a test from the daily question bank or triggers paid calls.
export async function publishRanking(day: string) {
  if (day !== sundayWindow().latest) return false;
  const batches = await prisma.paperPreparation.findMany({
    where: { day, kind: "RANKING" }, orderBy: { batch: "asc" },
    select: { items: true, quantity: true, state: true },
  });
  if (!batches.length || batches.some(b => b.state !== "ready" || !Array.isArray(b.items) || b.items.length !== b.quantity)) return false;
  const questions = batches.flatMap(b => b.items as unknown as MarkedWeeklyQuestion[]);
  if (questions.length !== RANKING_SIZE || new Set(questions.map(q => q.id)).size !== RANKING_SIZE ||
    questions.some(q => !q.text || q.choices.length !== 4 || !q.choices.some(c => q.correctId === c.id))) return false;
  await prisma.weeklyRankPaper.createMany({ data: [{ day, questions }], skipDuplicates: true });
  return true;
}

export async function personalWeeklyRank(day: string, userId: string) {
  const mine = await prisma.weeklyRankEntry.findUnique({
    where: { day_userId: { day, userId } },
    select: { score: true, elapsedSeconds: true, submittedAt: true },
  });
  if (!mine) return null;
  const faster = mine.elapsedSeconds === null
    ? { not: null }
    : { lt: mine.elapsedSeconds };
  const ahead = await prisma.weeklyRankEntry.count({
    where: { day, OR: [{ score: { gt: mine.score } }, { score: mine.score, elapsedSeconds: faster }] },
  });
  return { ...mine, rank: 1 + ahead };
}
export const weeklyBoard = cache(async (day: string, userId = "", page = 1) => {
  const offset = (page - 1) * 100;
  const [rows, mine, participants] = await Promise.all([
    prisma.$queryRaw<
      { id: string; name: string; score: number; rank: number; elapsedSeconds: number | null }[]
    >`
      SELECT e."userId" AS id, u.name, e.score, e."elapsedSeconds", (rank() OVER (ORDER BY e.score DESC, e."elapsedSeconds" ASC NULLS LAST))::int AS rank
      FROM "WeeklyRankEntry" e JOIN "User" u ON u.id = e."userId"
      WHERE e.day = ${day}
      ORDER BY e.score DESC, e."elapsedSeconds" ASC NULLS LAST, e."submittedAt", e."userId" LIMIT 100 OFFSET ${offset}`,
    userId ? personalWeeklyRank(day, userId) : null,
    prisma.weeklyRankEntry.count({ where: { day } }),
  ]);
  return { participants, rank: mine?.rank ?? null, score: mine?.score, elapsedSeconds: mine?.elapsedSeconds, submittedAt: mine?.submittedAt, rows };
});
export async function dashboardRank(userId: string) {
  const day = sundayWindow().latest;
  const { rank, participants } = await weeklyBoard(day, userId);
  return rank ? [{ rank, participants, title: "the Ranking Test" }] : [];
}

export function rankingAdmission(userId: string, day: string) {
  return { userId, operation: "sunday/" + day };
}

export function rankingStartTime(charge: { operation: string; createdAt: Date; rankingStartedAt: Date | null } | null, day: string) {
  return charge?.rankingStartedAt ?? (charge?.operation === "sunday/" + day ? charge.createdAt : null);
}
