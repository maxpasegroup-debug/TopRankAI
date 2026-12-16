import { canonicalExamCode } from "@/shared/exam-directory";
import type { SetupExam } from "@/shared/training-setup";
import { getDreamBook } from "./studio-dreams";

export async function getSetupExams(userId: string) {
  const book = await getDreamBook(userId);
  const saved: SetupExam[] = book.dreams.filter(d=>!d.waitingForResult).map(dream => ({
    date: dream.date, code: dream.code, name: dream.exam.shortName || dream.exam.name, guideOnly: dream.exam.guideOnly,
    level: dream.level, minutes: dream.target?.dailyMinutes ?? dream.plan?.minutes ?? 45,
    gap: dream.target?.paperGapMinutes ?? dream.plan?.paperGapMinutes ?? 45,
    papers: Math.max(1, dream.target?.papersPerDay ?? dream.plan?.preferredPapers ?? 1), start: dream.target?.dailyStartMinutes ?? dream.plan?.preferredStartMinutes ?? 480,
  }));
  const alternatives = saved.length ? [] : book.options.filter(exam => !exam.guideOnly && !book.dreams.some(d=>d.exam.id===exam.id && d.waitingForResult)).map(exam => ({
    date: "", code: canonicalExamCode(exam.code), name: exam.shortName || exam.name, guideOnly: false,
    level: "BEGINNER" as const, minutes: 45, papers: 1, start: 480,
  }));
  return { saved, alternatives, currentCode: book.active?.code ?? "", initialIntensity: book.active?.plan?.intensity ?? "Balanced" };
}
