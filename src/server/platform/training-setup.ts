import { includedPapers } from "@/shared/daily-workload";
import { canonicalExamCode } from "@/shared/exam-directory";
import { priorExperiences, confidenceLevels, type PriorAttempt, type SetupExam } from "@/shared/training-setup";
import { getDreamBook } from "./studio-dreams";

function savedAttempt(value: unknown): PriorAttempt | undefined {
  if (!value || typeof value !== "object" || !("kind" in value)) return;
  const confidence = confidenceLevels.find(v => "confidence" in value && value.confidence === v);
  if (value.kind === "first") return {kind:"first", confidence};
  const experience = priorExperiences.find(v => "experience" in value && value.experience === v);
  if (value.kind === "returning" && experience) return {kind:"returning", experience, confidence,
    rank:"rank" in value && typeof value.rank === "number" ? value.rank : null};
}
export async function getSetupExams(userId: string) {
  const book = await getDreamBook(userId);
  const saved: SetupExam[] = book.dreams.filter(d=>!d.waitingForResult).map(dream => ({
    priorAttempt:savedAttempt(dream.priorAttempt), date: dream.date, code: dream.code, name: dream.exam.shortName || dream.exam.name, guideOnly: dream.exam.guideOnly,
    level: dream.level, minutes: dream.target?.dailyMinutes ?? dream.plan?.minutes ?? 45,
    gap: dream.target?.paperGapMinutes ?? dream.plan?.paperGapMinutes ?? 45,
    papers: Math.max(1, dream.target?.papersPerDay ?? dream.plan?.preferredPapers ?? includedPapers(dream.level)), start: dream.target?.dailyStartMinutes ?? dream.plan?.preferredStartMinutes ?? 480,
  }));
  const alternatives = saved.length ? [] : book.options.filter(exam => !exam.guideOnly && !book.dreams.some(d=>d.exam.id===exam.id && d.waitingForResult)).map(exam => ({
    date: "", code: canonicalExamCode(exam.code), name: exam.shortName || exam.name, guideOnly: false,
    level: "BEGINNER" as const, minutes: 45, papers: 1, start: 480,
  }));
  return { saved, alternatives, version:book.personalizationVersion, initialStartingPoint:book.startingPoint, currentCode: book.active?.code ?? "", initialIntensity: book.active?.plan?.intensity ?? "Balanced" };
}
