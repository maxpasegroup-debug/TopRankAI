import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";

const fields = {
  id: true,
  text: true,
  figureAlt: true,
  type: true,
  difficulty: true,
  numericalAnswer: true,
  explanation: true,
  subject: { select: { id: true, name: true } },
  topic: {
    select: {
      id: true,
      title: true,
      chapter: { select: { title: true, unit: { select: { title: true } } } },
    },
  },
  options: {
    where: { active: true },
    orderBy: { order: "asc" },
    select: { id: true, code: true, text: true, isCorrect: true },
  },
} as const;
type Question = Prisma.QuestionGetPayload<{ select: typeof fields }>;

// Only server-side grading and review may read the complete snapshot, which includes answer keys.
export async function frozenQuestions(
  paper: { id: string; questionIds: string[] },
  db: Prisma.TransactionClient = prisma,
) {
  const existing = await db.examPaperSnapshot.findUnique({
    where: { dailyExamId: paper.id },
  });
  if (existing) return existing.questions as unknown as Question[];
  const questions = await db.question.findMany({
    where: { id: { in: paper.questionIds } },
    select: fields,
  });
  if (questions.length !== paper.questionIds.length)
    throw new Error("This paper contains an unavailable question.");
  const snapshot = await db.examPaperSnapshot.upsert({
    where: { dailyExamId: paper.id },
    create: { dailyExamId: paper.id, questions },
    update: {},
  });
  return snapshot.questions as unknown as Question[];
}
