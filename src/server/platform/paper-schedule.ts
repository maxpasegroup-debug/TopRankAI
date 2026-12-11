import { matchesOfficialPaper } from "./patterns";
import { prisma } from "@/server/db";
import { dailySchedule, EXAM_BREAK_MINUTES } from "@/shared/daily-workload";
import { partForSlot, type CandidateExam } from "./candidate";
import { formatDateTime, todayDate } from "./utils";

export async function getPaperSchedule(userId: string, exam: CandidateExam, day = todayDate()) {
  const gap = exam.paperGapMinutes ?? EXAM_BREAK_MINUTES;
  const [papers, lastSubmission] = await Promise.all([
    prisma.dailyExam.findMany({
      where: { userId, examId: exam.examId, scheduledDate: day },
      select: { slot: true, questionIds:true, configSnapshot:true, durationMinutes: true, status: true, submittedAt: true, attempt: { select: { deadline: true } } },
    }),
    prisma.dailyExam.findFirst({
      where: { userId, examId: exam.examId, slot: { gte: 0, lt: 1000 }, scheduledDate: { lt: day },
        submittedAt: { gt: new Date(day.getTime() - (330 + gap) * 60_000) } },
      orderBy: { submittedAt: "desc" }, select: { submittedAt: true },
    }),
  ]);
  const durations = Array.from({ length: exam.papersPerDay }, (_, slot) =>
    papers.find(paper => paper.slot === slot)?.durationMinutes ?? partForSlot(exam, day, slot)?.durationMinutes ?? exam.durationMinutes);
  return dailySchedule(day, exam.papersPerDay, durations, papers, lastSubmission?.submittedAt, exam.dailyStartMinutes, gap).map(sitting=>({...sitting,hasPaper:papers.some(p=>p.slot===sitting.slot && (p.attempt || matchesOfficialPaper(p,partForSlot(exam,day,p.slot),exam.code)))}));
}

export async function checkPaperSlot(userId: string, exam: CandidateExam, slot: number, day: Date) {
  const schedule = await getPaperSchedule(userId, exam, day);
  const sitting = schedule[slot];
  if (!sitting) throw new Error("This paper is outside your daily plan.");
  if (slot && schedule[slot - 1].status !== "SUBMITTED") throw new Error("Submit the preceding paper to start your break.");
  if (!sitting.available) throw new Error(`Your next paper opens at ${formatDateTime(sitting.startsAt)} IST after a ${exam.paperGapMinutes ?? EXAM_BREAK_MINUTES}-minute break.`);
}
