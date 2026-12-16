import { prisma } from "@/server/db";
import { getAttemptResult } from "./daily-exam";
import type { MarkedWeeklyQuestion } from "@/shared/sunday-exam";
import type { StudyNotes } from "@/server/ai/tasks";

export async function questionForNote(userId: string, source: string, questionId: string) {
  if (source.startsWith("ranking/")) {
    const day = source.slice("ranking/".length);
    const entry = await prisma.weeklyRankEntry.findUnique({
      where: { day_userId: { day, userId } }, select: { paper: { select: { questions: true } } },
    });
    const questions = entry?.paper.questions as MarkedWeeklyQuestion[] | undefined;
    const q = questions?.find(item => item.id === questionId);
    if (!q) return null;
    return {
      attemptId: null, rankingDay: day, examCode:null, examId: "general", examName: "Ranking Test",
      paperTitle: "Ranking Test · " + day, topic: "General aptitude", stem: q.text,
      evidence: { options: q.choices.map(c => c.text), correct: q.choices.find(c => c.id === q.correctId)?.text },
    };
  }
  const owned = await prisma.examAttempt.findFirst({
    where: { id: source, userId, status: "SUBMITTED" }, select: { id: true },
  });
  if (!owned) return null;
  const { attempt, review } = await getAttemptResult(userId, source);
  const q = review.find(item => item.id === questionId);
  if (!q) return null;
  return {
    attemptId: owned.id, rankingDay: null, examCode:attempt.examCode, examId: attempt.examId, examName: attempt.examName,
    paperTitle: attempt.title, topic: q.subject, stem: q.text,
    evidence: {
      options: q.options.map(o => o.text), correct: q.numericalAnswer ?? q.options.filter(o => o.isCorrect).map(o => o.text),
      chosen: q.selected.map(value => q.options.find(o => o.id === value || o.code === value)?.text ?? value),
      outcome: q.status, explanation: q.explanation,
    },
  };
}

export function noteText(note: StudyNotes) {
  const sections = [note.overview, "## Key points", ...note.keyPoints.map(p => "- " + p)];
  if (note.formulas.length) sections.push("## Formulas", ...note.formulas.map(p => "- " + p));
  if (note.workedExample) sections.push("## Worked example", note.workedExample.question, note.workedExample.solution);
  if (note.commonMistakes.length) sections.push("## Common mistakes", ...note.commonMistakes.map(p => "- " + p));
  return sections.join("\n");
}
