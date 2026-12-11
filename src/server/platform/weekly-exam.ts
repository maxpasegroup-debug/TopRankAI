
import { cache } from "react";
import { prisma } from "@/server/db";
import { sundayWindow, type MarkedWeeklyQuestion } from "@/shared/sunday-exam";
export class WeeklyPaperUnavailable extends Error {}
export const prepareSunday = cache(async (day: string) => {
  const existing = await prisma.weeklyRankPaper.findUnique({ where: { day } });
  if (
    existing &&
    Array.isArray(existing.questions) &&
    existing.questions.length === 50
  )
    return existing;
  if (existing) {
    const [started, submitted] = await Promise.all([
      prisma.activityCharge.count({ where: { operation: "sunday/" + day } }),
      prisma.weeklyRankEntry.count({ where: { day } }),
    ]);
    if (started || submitted || day < sundayWindow().latest) return existing;
  }
  // Every learner sits the same frozen set. Prefer broadly applicable aptitude topics.
  const ids = await prisma.$queryRaw<{ id: string }[]>`
    WITH pool AS (
      SELECT DISTINCT ON (lower(trim(q.text))) q.id,q.text,s.name AS subject FROM "Question" q
      JOIN "Subject" s ON s.id=q."subjectId"
      WHERE q.active AND q."figureAlt" IS NULL AND q."sourceType" <> 'SEED' AND q.status='PUBLISHED' AND q."reviewStatus"='REVIEWED' AND q.type='SINGLE_CHOICE'
        AND s.name ~* 'aptitude|reasoning|general knowledge|general awareness|english|numerical|quantitative'
        AND EXISTS (SELECT 1 FROM "QuestionExam" link JOIN "Exam" e ON e.id=link."examId"
          WHERE link."questionId"=q.id AND link.active AND link.status='PUBLISHED' AND e.active AND e.status='PUBLISHED')
        AND (SELECT count(*)>=2 AND count(*) FILTER (WHERE o."isCorrect")=1 FROM "QuestionOption" o WHERE o."questionId"=q.id AND o.active)
      ORDER BY lower(trim(q.text)),q.id
    ) SELECT id FROM pool ORDER BY md5(id || ${day}) LIMIT 50`;
  const bank = await prisma.question.findMany({
    where: {
      id: { in: ids.map((q) => q.id) },
      active: true,
      reviewStatus: "REVIEWED",
      status: "PUBLISHED",
    },
    select: {
      id: true,
      text: true,
      options: {
        where: { active: true },
        orderBy: [{ order: "asc" }, { id: "asc" }],
        select: { id: true, text: true, isCorrect: true },
      },
    },
  });
  const questions: MarkedWeeklyQuestion[] = ids.flatMap(({ id }) => {
    const q = bank.find((q) => q.id === id),
      correct = q?.options.filter((o) => o.isCorrect);
    if (!q || q.options.length < 2 || correct?.length !== 1) return [];
    return [
      {
        id,
        text: q.text,
        choices: q.options.map(({ id, text }) => ({ id, text })),
        correctId: correct[0].id,
      },
    ];
  });
  const prepared = await prisma.paperPreparation.findMany({where:{day,kind:"RANKING",written:{gt:0}},orderBy:{batch:"asc"},select:{items:true}});
  const unique = new Set<string>();
  const frozen=[...prepared.flatMap(r=>Array.isArray(r.items)?r.items as unknown as MarkedWeeklyQuestion[]:[]),...questions].filter(q=>{
    const key=q.text.toLowerCase().replace(/\s+/g," ").trim();
    if(unique.has(key)) return false;
    unique.add(key); return true;
  }).slice(0,50);
  if(frozen.length!==50) throw new WeeklyPaperUnavailable("EVA is preparing the 50-question Ranking Test. Check back shortly.");
  if (existing) {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT day FROM "WeeklyRankPaper" WHERE day=${day} FOR UPDATE`;
      if (
        await tx.activityCharge.count({ where: { operation: "sunday/" + day } })
      )
        return;
      await tx.weeklyRankPaper.updateMany({
        where: {
          day,
          entries: { none: {} },
          questions: { equals: existing.questions! },
        },
        data: { questions: frozen },
      });
    });
  } else {
    await prisma.weeklyRankPaper.createMany({
      data: [{ day, questions: frozen }],
      skipDuplicates: true,
    });
  }
  return prisma.weeklyRankPaper.findUniqueOrThrow({ where: { day } });
});
export async function personalWeeklyRank(day: string, userId: string) {
  const mine = await prisma.weeklyRankEntry.findUnique({
    where: { day_userId: { day, userId } },
    select: { score: true, elapsedSeconds: true },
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
  return { participants, rank: mine?.rank ?? null, score: mine?.score, elapsedSeconds: mine?.elapsedSeconds, rows };
});
export async function dashboardRank(userId: string) {
  const day = sundayWindow().latest;
  const { rank, participants } = await weeklyBoard(day, userId);
  return rank ? [{ rank, participants, title: "the Ranking Test" }] : [];
}

export async function availableWeeklyPaper(day: string) {
  try {
    return await prepareSunday(day);
  } catch (error) {
    if (error instanceof WeeklyPaperUnavailable) return null;
    throw error;
  }
}

// Honour a purchase of the retired preview during its original competition week.
export function rankingAdmission(userId: string, day: string) {
  const from = new Date(day + "T00:00:00+05:30");
  return {
    userId,
    OR: [
      { operation: "sunday/" + day },
      { operation: "sunday/general-practice-1", createdAt: { gte: from, lt: new Date(+from + 7 * 86400000) } },
    ],
  };
}

export function rankingStartTime(charge: { operation: string; createdAt: Date; rankingStartedAt: Date | null } | null, day: string) {
  return charge?.rankingStartedAt ?? (charge?.operation === "sunday/" + day ? charge.createdAt : null);
}
