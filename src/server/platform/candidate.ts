import { canonicalExamCode } from "@/shared/exam-directory";
import { includedPapers, paperCount } from "@/shared/daily-workload";
import { isPaid, planForSubscription } from "@/shared/plans";
import { cache } from "react";
import { prisma } from "@/server/db";
import { selectedPapers } from "@/shared/paper-choices";
import { readExamPattern, type PatternPart } from "./patterns";
import { dateFromKey, localDateKey, addDays, percent, todayDate, toNumber } from "./utils";
import { getUnreadNotificationCount } from "./notifications";

export type CandidateExam = {
  targetId: string;
  examId: string;
  code: string;
  name: string;
  shortName: string | null;
  category: string | null;
  level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED" | "EXTREME";
  waitingForResult?: boolean;
  papersPerDay: number;
  includedPapers: number;
  dailyStartMinutes: number;
  paperGapMinutes?: number;
  monthlyUntil: Date | null;
  targetYear: number;
  dailyMinutes: number;
  targetExamDate: Date | null;
  durationMinutes: number;
  dailyTestQuestions: number;
  dailyTestMinutes: number;
  positiveMarks: number;
  negativeMarks: number;
  totalQuestions: number;
  officialUrl: string | null;
  subjectCount: number;
  parts: PatternPart[];
  firstStudyDay: number;
  part: PatternPart | null;
  patternNote: string | null;
};

export function partForSlot(exam: Pick<CandidateExam, "parts" | "firstStudyDay" | "part">, day: Date, slot: number) {
  if (!exam.parts?.length) return exam.part;
  const elapsedDays = Math.max(0, Math.floor((day.getTime() - exam.firstStudyDay) / 86_400_000));
  return exam.parts[(elapsedDays + slot) % exam.parts.length];
}

export const getCandidateExams = cache(async (userId: string): Promise<CandidateExam[]> => {
  const targets = await prisma.candidateExamTarget.findMany({
    where: { userId, active: true, exam: { active: true } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    include: {
      user: { select: { dreams: {where:{waitingForResult:true,archived:false},select:{code:true}}, subscription: { select: { plan: true, status: true, endsAt: true } } } },
      exam: {
        include: {
          configuration: true,
          examCategory: true,
          _count: { select: { examSubjects: true } },
        },
      },
    },
  });

  return targets.map((target) => {
    const subscription = target.user.subscription;
    const plan = planForSubscription(subscription);
    const monthly = isPaid(plan);
    const pattern = readExamPattern(target.exam.configuration?.sections);
    const parts = selectedPapers(target.exam.code, pattern?.parts ?? [], {
      partCodes: target.examParts?.length ? target.examParts : undefined, partCode: target.examPart ?? undefined,
    });
    const firstStudyDay = dateFromKey(localDateKey(target.createdAt)).getTime();
    const part = partForSlot({ parts, firstStudyDay, part: null }, todayDate(), 0) ?? null;
    const duration = part?.durationMinutes ?? target.exam.configuration?.durationMinutes ?? 60;
    const count = paperCount(target.preparationLevel, target.dailyPaperCount);
    return {
      targetId: target.id,
      examId: target.examId,
      code: target.exam.code,
      name: target.exam.name,
      shortName: target.exam.shortName,
      category: target.exam.examCategory?.name ?? target.exam.category,
      level: target.preparationLevel,
      waitingForResult: target.user.dreams?.some(d=>d.code===canonicalExamCode(target.exam.code)) ?? false,
      papersPerDay: count,
      includedPapers: includedPapers(target.preparationLevel),
      dailyStartMinutes: target.dailyStartMinutes,
      paperGapMinutes: target.paperGapMinutes,
      monthlyUntil: monthly ? subscription!.endsAt : null,
      targetYear: target.targetYear,
      dailyMinutes: target.dailyMinutes,
      targetExamDate: target.targetExamDate,
      durationMinutes: duration,
      dailyTestQuestions: target.exam.configuration?.dailyTestQuestions ?? 8,
      dailyTestMinutes: target.exam.configuration?.dailyTestMinutes ?? 12,
      positiveMarks: toNumber(target.exam.configuration?.positiveMarks ?? 4),
      negativeMarks: toNumber(target.exam.configuration?.negativeMarks ?? 1),
      totalQuestions: part?.totalQuestions ?? target.exam.configuration?.totalQuestions ?? 60,
      officialUrl: target.exam.officialUrl,
      subjectCount: target.exam._count.examSubjects,
      parts, firstStudyDay, part,
      patternNote: pattern?.note ?? null,
    };
  });
});

export async function getSelectedExam(userId: string, code?: string | null): Promise<CandidateExam | null> {
  const exams = await getCandidateExams(userId);
  if (!exams.length) return null;
  if (code) return exams.find((exam) => exam.code.toLowerCase() === code.toLowerCase()) ?? null;
  return exams[0];
}

export async function assertExamTarget(userId: string, examId: string) {
  const target = await prisma.candidateExamTarget.findFirst({
    where: { userId, examId, active: true },
    include: { exam: { include: { configuration: true } } },
  });
  if (!target) throw new Error("This exam is not part of your preparation plan.");
  return target;
}

export const computeStreak = cache(async (userId: string, examId?: string): Promise<number> => {
  const [records, freezes] = await Promise.all([
    prisma.performanceRecord.findMany({
      where: { userId, testsAttended: { gt: 0 }, ...(examId ? { examId } : {}) },
      orderBy: { recordDate: "desc" },
      take: 400,
      select: { recordDate: true },
    }),
    prisma.streakFreeze.findMany({
      where: { userId, ...(examId ? { examId } : {}) },
      select: { freezeDate: true },
    }),
  ]);
  if (!records.length) return 0;
  const days = new Set(records.map((record) => record.recordDate.toISOString().slice(0, 10)));
  const frozen = new Set(freezes.map((freeze) => freeze.freezeDate.toISOString().slice(0, 10)));
  const today = todayDate();
  const todayKey = today.toISOString().slice(0, 10);
  const yesterdayKey = addDays(today, -1).toISOString().slice(0, 10);
  if (!days.has(todayKey) && !days.has(yesterdayKey) && !frozen.has(yesterdayKey)) return 0;
  let cursor = days.has(todayKey) ? today : addDays(today, -1);
  let streak = 0;
  while (true) {
    const key = cursor.toISOString().slice(0, 10);
    if (days.has(key)) streak += 1;
    else if (!frozen.has(key)) break;
    cursor = addDays(cursor, -1);
    if (streak > 400) break;
  }
  return streak;
});

export const getSyllabusCompletion = cache(async (userId: string, examId: string) => {
  const scope = { active: true, chapter: { active: true, unit: { examId, active: true } } };
  const [total, completed] = await Promise.all([
    prisma.syllabusTopic.count({ where: scope }),
    prisma.syllabusTopic.count({ where: { ...scope, OR: [
      { progress: { some: { userId, status: "COMPLETED" } } },
      { questions: { some: { userAnswers: { some: { status: "CORRECT", attempt: { userId, examId, status: "SUBMITTED" } } } } } },
    ] } }),
  ]);
  return { total, completed, percent: percent(completed, total) };
});

export async function getDashboardData(userId: string, examCode?: string | null) {
  const exams = await getCandidateExams(userId);
  const selected = (examCode ? exams.find((exam) => exam.code.toLowerCase() === examCode.toLowerCase()) : exams[0]) ?? null;
  const today = todayDate();

  if (!selected) {
    return { exams, selected: null, today, dailyExams: [], recentAttempts: [], streak: 0, streaks: [], revisionDue: 0, goals: [], unreadNotifications: 0, syllabus: { total: 0, completed: 0, percent: 0 }, nextEvent: null, achievements: { earned: 0, total: 0 }, performance: [] };
  }

  const [dailyExams, recentAttempts, streaks, revisionDue, goals, unreadNotifications, syllabus, nextEvent, earnedAchievements, totalAchievements, performance] = await Promise.all([
    prisma.dailyExam.findMany({
      where: { userId, examId: selected.examId, scheduledDate: today, slot: { gte: 0, lt: 1000 } },
      orderBy: { slot: "asc" },
      include: { attempt: { select: { id: true, status: true, obtainedMarks: true, totalMarks: true, accuracy: true } } },
    }),
    prisma.examAttempt.findMany({
      where: { userId, examId:selected.examId, status: "SUBMITTED" },
      orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
      take: 5,
      include: { exam: { select: { code: true, name: true } }, dailyExam: { select: { title: true, scheduledDate: true } } },
    }),
    Promise.all(
      exams.map(async (entry) => ({
        examId: entry.examId,
        label: entry.shortName ?? entry.name,
        streak: await computeStreak(userId, entry.examId),
      })),
    ),
    prisma.revisionQueue.count({ where: { userId, examId:selected.examId,status: "PENDING", dueDate: { lte: today } } }),
    prisma.dailyGoal.findMany({ where: { userId, examId: selected.examId, goalDate: today }, orderBy: { order: "asc" } }),
    getUnreadNotificationCount(userId),
    getSyllabusCompletion(userId, selected.examId),
    prisma.examCalendar.findFirst({
      where: { examId:selected.examId, startDate: { gte: today }, status: { in: ["CONFIRMED", "TENTATIVE"] } },
      orderBy: { startDate: "asc" },
      include: { exam: { select: { code: true, name: true } } },
    }),
    prisma.userAchievement.count({ where: { userId } }),
    prisma.achievementDefinition.count({ where: { active: true } }),
    prisma.performanceRecord.findMany({ where: { userId, examId: selected.examId }, orderBy: { recordDate: "desc" }, take: 14 }),
  ]);

  return {
    exams,
    selected,
    today,
    dailyExams,
    recentAttempts,
    streak: streaks.find((entry) => entry.examId === selected.examId)?.streak ?? 0,
    streaks,
    revisionDue,
    goals,
    unreadNotifications,
    syllabus,
    nextEvent,
    achievements: { earned: earnedAchievements, total: totalAchievements },
    performance: performance.reverse(),
  };
}
