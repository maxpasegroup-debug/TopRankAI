import { matchesOfficialPaper } from "./patterns";
import { featureObject } from "./training-wallet";
import { prisma } from "@/server/db";
import { dailySchedule, EXAM_BREAK_MINUTES, validPaperGap } from "@/shared/daily-workload";
import { partForSlot, type CandidateExam } from "./candidate";
import { formatDateTime, todayDate } from "./utils";

export async function getPaperSchedule(userId: string, exam: CandidateExam, day = todayDate()) {
  if (exam.waitingForResult) return [];
  const gap = exam.paperGapMinutes != null && validPaperGap(exam.paperGapMinutes) ? exam.paperGapMinutes : EXAM_BREAK_MINUTES;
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
  // Even immediate submissions must observe the gap. Only allocate slots that can open this study day.
  const slotsToday = Math.min(exam.papersPerDay, 1 + Math.floor(1439 / gap));
  const durations = Array.from({ length: slotsToday }, (_, slot) =>
    papers.find(paper => paper.slot === slot)?.durationMinutes ?? partForSlot(exam, day, slot)?.durationMinutes ?? exam.durationMinutes);
  return dailySchedule(day, slotsToday, durations, papers, lastSubmission?.submittedAt, exam.dailyStartMinutes, gap).map(sitting=>{
    const paper = papers.find(p => p.slot === sitting.slot);
    const paid = paper && featureObject(paper.configSnapshot).preparationPaid === true;
    return {...sitting, available:sitting.available || !!paid, hasPaper: !!paper && (!!paper.attempt || paid || matchesOfficialPaper(paper,partForSlot(exam,day,paper.slot),exam.code))};
  });
}

export async function checkPaperSlot(userId: string, exam: CandidateExam, slot: number, day: Date) {
  const schedule = await getPaperSchedule(userId, exam, day);
  const sitting = schedule[slot];
  if (!sitting) throw new Error("This paper is outside your daily plan.");
  if (slot && schedule[slot - 1].status !== "SUBMITTED") throw new Error("Submit the preceding paper to start your break.");
  if (!sitting.available) throw new Error(`Your next paper opens at ${formatDateTime(sitting.startsAt)} IST after a ${exam.paperGapMinutes ?? EXAM_BREAK_MINUTES}-minute break.`);
  return sitting;
}
