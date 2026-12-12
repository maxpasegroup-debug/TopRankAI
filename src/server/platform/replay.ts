import "server-only";
import { prisma } from "@/server/db";
import { getProSubscription } from "./pro";
import { frozenQuestions } from "./frozen-paper";
import { gradeAnswer, playerQuestions, readPaperQuestions } from "./daily-exam";

export const REDO_WINDOW_MS = 72 * 60 * 60 * 1000;

export async function hasTimerPractice(userId: string) {
  const sub = await prisma.subscription.findUnique({ where: { userId }, select: { features: true } });
  const flags = sub?.features;
  return !!flags && typeof flags === "object" && !Array.isArray(flags) && flags.timerPractice === true;
}

// A private timer check, kept outside the question bank and generation pipeline.
const timingItems: [string, string[], number][] = [
  ["Which number comes next in 3, 6, 12, 24?", ["30", "36", "48", "54"], 2],
  ["How many minutes are in a quarter of an hour?", ["10", "15", "20", "25"], 1],
  ["Which word means the opposite of ‘early’?", ["Soon", "Late", "First", "Quick"], 1],
  ["A pen costs ₹12. How much do four pens cost?", ["₹36", "₹40", "₹44", "₹48"], 3],
  ["Which shape has exactly three sides?", ["Triangle", "Rectangle", "Circle", "Hexagon"], 0],
  ["What is half of 86?", ["42", "46", "43", "48"], 2],
  ["If today is Tuesday, which day is two days later?", ["Sunday", "Friday", "Wednesday", "Thursday"], 3],
  ["Which fraction equals 25%?", ["1/2", "1/4", "3/4", "1/5"], 1],
  ["How many metres are in two kilometres?", ["2,000", "200", "20", "20,000"], 0],
  ["A clock shows 9:50 am. What time will it show after 12 minutes?", ["9:58 am", "10:12 am", "10:02 am", "10:20 am"], 2],
];

function timerPaper() {
  const paper = timingItems.map(([text, choices], i) => ({
    id: String(i + 1), position: i + 1, text, section: "Timer check", type: "SINGLE_CHOICE",
    subject: "EVA timer test", difficulty: "EASY", topic: null,
    options: choices.map((text, j) => ({ id: String(j), code: "ABCD"[j], text })),
  }));
  return {
    paper, durationMinutes: 12, expiresAt: null,
    answers: paper.map((q, i) => ({
      ...q, marks: 1, penalty: 0, numericalAnswer: null, explanation: null,
      options: q.options.map((o, j) => ({ ...o, isCorrect: j === timingItems[i][2] })),
    })),
  };
}

async function loadReplay(userId: string, id: string) {
  if (!await getProSubscription(userId)) return null;
  if (id === "timer") return await hasTimerPractice(userId) ? timerPaper() : null;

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
      ...q, marks: row && row.marks > 0 ? row.marks : Number(link?.marks ?? 4),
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
  return { paper, expiresAt, durationMinutes, totalMarks: Number(answers.reduce((sum, q) => sum + q.marks, 0).toFixed(2)) };
}

export async function gradeReplay(userId: string, id: string, responses: { questionId: string; selected: string[] }[]) {
  const data = await loadReplay(userId, id);
  if (!data) return null;
  const selections = new Map(responses.map(r => [r.questionId, r.selected]));
  let marks = 0;
  const review = data.answers.map(q => {
    const selected = selections.get(q.id) ?? [];
    const status = gradeAnswer(q, selected);
    marks += status === "CORRECT" ? q.marks : status === "INCORRECT" ? -q.penalty : 0;
    const correct = q.numericalAnswer ?? q.options.filter(o => o.isCorrect).map(o => o.code + ". " + o.text).join(", ");
    return { id: q.id, status, correct, explanation: q.explanation };
  });
  return { marks: Number(marks.toFixed(2)), review };
}
