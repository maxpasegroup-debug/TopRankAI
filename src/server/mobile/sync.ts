import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "../db";
import { GENERAL } from "../platform/learning-check";
import { sundayWindow } from "@/shared/sunday-exam";
import { rankingAdmission } from "../platform/weekly-exam";
import type { Book, Data } from "./student";

export async function inProgress(userId: string, book: Book) {
  const day = sundayWindow().latest;
  const [papers, checks, weekly] = await Promise.all([
    prisma.examAttempt.findMany({
      where: { userId, status: "IN_PROGRESS", deadline: { gt: new Date() }, reviewStartedAt: null },
      orderBy: { deadline: "asc" },
      select: { dailyExamId: true, draftIndex: true, exam: { select: { name: true, shortName: true } },
        dailyExam: { select: { title: true } } },
    }),
    prisma.learningCheck.findMany({
      where: { userId, scope: { in: [GENERAL, ...book.dreams.map(d => d.code)] }, submittedAt: null },
      select: { scope: true }, orderBy: { startedAt: "desc" }, distinct: ["scope"],
    }),
    prisma.activityCharge.findUnique({
      where: { userId_operation: rankingAdmission(userId, day) }, select: { operation: true },
    }),
  ]);
  return [
    ...papers.map(p => ({ screen: "paper", id: p.dailyExamId, title: p.dailyExam.title,
      sub: (p.exam.shortName || p.exam.name) + " · Question " + (p.draftIndex + 1) + " · Timer running" })),
    ...checks.map(c => {
      const dream = book.dreams.find(d => d.code === c.scope);
      return { screen: "assessment", id: c.scope, title: dream?.exam.shortName || dream?.exam.name || "General skills",
        sub: "Resume assessment" };
    }),
    ...(weekly ? [{ screen: "rank", id: day, title: "Weekly Ranking Test", sub: "Resume test · Timer running" }] : []),
  ];
}

export const threadKey = z.union([z.literal("history"), z.uuid()]);
export async function conversations(userId: string, examId: string, data: Data) {
  const requested = threadKey.optional().parse(data.threadId);
  const page = z.number().int().min(0).max(9999).default(0).parse(data.page);
  const limit = z.number().int().min(1).max(4000).default(40).parse(data.limit);
  const note = requested && requested !== "history" ? await prisma.learnerExamNote.findFirst({
    where: { userId, id: requested }, select: { examId: true, examName: true },
  }) : null;
  const exam = note?.examId ?? examId;
  // Match the web workspace, including the original unthreaded history.
  const threads = await prisma.$queryRaw<{ id: string; title: string }[]>`
    SELECT COALESCE("threadId",'history') AS id, left((array_agg(prompt ORDER BY "createdAt",operation))[1],120) AS title
    FROM "ActivityCharge" WHERE "userId"=${userId} AND "examId"=${exam} AND reply IS NOT NULL AND prompt IS NOT NULL
    GROUP BY "threadId" ORDER BY max("createdAt") DESC, COALESCE("threadId",'history') LIMIT 21 OFFSET ${page * 20}`;
  const fresh = randomUUID();
  const threadId = requested ?? threads[0]?.id ?? fresh;
  const rows = await prisma.activityCharge.findMany({
    where: { userId, examId: exam, threadId: threadId === "history" ? null : threadId,
      prompt: { not: null }, reply: { not: null } },
    orderBy: [{ createdAt: "desc" }, { operation: "desc" }],
    select: { prompt: true, reply: true }, take: limit + 1,
  });
  return { threadId, fresh, examId: exam, examName: note?.examName, threads: threads.slice(0,20),
    more: threads.length > 20, older: rows.length > limit && limit < 4000, messages: rows.slice(0, limit).reverse() };
}
