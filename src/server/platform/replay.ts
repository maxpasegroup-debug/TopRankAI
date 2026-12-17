import "server-only";
import { prisma } from "@/server/db";
import { getProSubscription } from "./pro";
import { frozenQuestions } from "./frozen-paper";
import { gradeAnswer, playerQuestions, readPaperQuestions, subsetCredit } from "./daily-exam";

export const REDO_WINDOW_MS = 72 * 60 * 60 * 1000;

async function loadReplay(userId: string, id: string) {
  if (!await getProSubscription(userId)) return null;

  const attempt = await prisma.examAttempt.findFirst({
    where: { userId, dailyExamId: id, status: "SUBMITTED", submittedAt: { gt: new Date(Date.now() - REDO_WINDOW_MS) } },
    select: { submittedAt: true, examId: true, dailyExam: { select: {
      id: true, questionIds: true, configSnapshot: true, durationMinutes: true,
    } } },
  });
  if (!attempt?.submittedAt) return null;
  const daily = attempt.dailyExam;
  const questions = await frozenQuestions(daily);
  const paper = playerQuestions(daily, questions);
  if (!paper.length || paper.length !== daily.questionIds.length) return null;
  const plan = new Map(readPaperQuestions(daily.configSnapshot).map(row => [row.questionId, row]));
  const missing = daily.questionIds.filter(id => !plan.get(id)?.marks);
  const links = missing.length ? await prisma.questionExam.findMany({
    where: { examId: attempt.examId, questionId: { in: missing } },
    select: { questionId: true, marks: true, negativeMarks: true },
  }) : [];
  const answers = questions.map(q => {
    const row = plan.get(q.id);
    const link = links.find(l => l.questionId === q.id);
    return {
      ...q, qualifyingOnly: row?.qualifyingOnly, partialCredit: row?.partialCredit, marks: row && row.marks > 0 ? row.marks : Number(link?.marks ?? 4),
      penalty: row ? row.negativeMarks : Number(link?.negativeMarks ?? 1),
    };
  });
  const expiresAt = +attempt.submittedAt + REDO_WINDOW_MS;
  if (expiresAt <= Date.now()) return null;
  return { paper, answers, expiresAt, durationMinutes: daily.durationMinutes };
}

export async function openReplay(userId: string, id: string) {
  const data = await loadReplay(userId, id);
  if (!data) return null;
  const { paper, expiresAt, durationMinutes, answers } = data;
  return { paper, expiresAt, durationMinutes, totalMarks: Number(answers.reduce((sum, q) => q.qualifyingOnly ? sum : sum + q.marks, 0).toFixed(2)) };
}

export async function gradeReplay(userId: string, id: string, responses: { questionId: string; selected: string[] }[]) {
  const data = await loadReplay(userId, id);
  if (!data) return null;
  const selections = new Map(responses.map(r => [r.questionId, r.selected]));
  let marks = 0;
  const review = data.answers.map(q => {
    const selected = selections.get(q.id) ?? [];
    const status = gradeAnswer(q, selected);
    const partial = q.partialCredit ? subsetCredit(q.options,selected) : 0;
    if (!q.qualifyingOnly) marks += status === "CORRECT" ? q.marks : status === "INCORRECT" ? partial || -q.penalty : 0;
    const correct = q.numericalAnswer ?? q.options.filter(o => o.isCorrect).map(o => o.code + ". " + o.text).join(", ");
    return { id: q.id, status, correct, explanation: q.explanation };
  });
  return { marks: Number(marks.toFixed(2)), review };
}
