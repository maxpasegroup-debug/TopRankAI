import { prisma } from "@/server/db";
import { loadReviewedPool } from "./custom-tests";
import { partForSlot, type CandidateExam } from "./candidate";
import { getPaperSchedule } from "./paper-schedule";
import { todayDate, formatDateTime } from "./utils";
import { lockAccount } from "./training-wallet";
import { SubscriptionRequired } from "./study-access";
import { mockMonthlyActive } from "@/shared/daily-workload";

export type FocusKind = "weakness" | "revision";
export type TrainingKind = "daily" | FocusKind;
export type Session = {
  kind: TrainingKind;
  title: string;
  detail: string;
  status: "Ready" | "In progress" | "Completed" | "Upcoming" | "Locked";
  count?: number;
  minutes?: number;
  href?: string;
  slot?: number;
};
const slots = { weakness: -11, revision: -12 } as const;
const titles = {
  daily: "Daily Practice Exam",
  weakness: "Weakness Training",
  revision: "Revision Exam",
} as const;
type Pool = Awaited<ReturnType<typeof loadReviewedPool>>;
type Answer = {
  questionId: string;
  status: string;
  question: { subjectId: string };
};

export function focusCandidates(answers: Answer[], pool: Pool) {
  // Newest submission first. A later correct answer retires a question from revision.
  const latest = new Map<string, Answer>();
  for (const answer of answers)
    if (!latest.has(answer.questionId)) latest.set(answer.questionId, answer);
  const subjects = new Map<string, { missed: number; total: number }>();
  for (const a of latest.values()) {
    const subject = subjects.get(a.question.subjectId) ?? {
      missed: 0,
      total: 0,
    };
    subject.total++;
    if (a.status !== "CORRECT") subject.missed++;
    subjects.set(a.question.subjectId, subject);
  }
  const available = new Set(pool.map((q) => q.subjectId));
  const weakest = [...subjects.entries()]
    .filter(([id, s]) => s.missed && available.has(id))
    .sort(
      (a, b) =>
        b[1].missed / b[1].total - a[1].missed / a[1].total ||
        b[1].missed - a[1].missed ||
        a[0].localeCompare(b[0]),
    )[0]?.[0];
  const weakness = pool
    .filter((q) => q.subjectId === weakest)
    .sort(
      (a, b) =>
        Number(latest.has(a.questionId)) - Number(latest.has(b.questionId)) ||
        a.questionId.localeCompare(b.questionId),
    )
    .slice(0, 10);
  const byId = new Map(pool.map((q) => [q.questionId, q]));
  const revision = [...latest.values()]
    .filter((a) => a.status !== "CORRECT")
    .flatMap((a) => byId.get(a.questionId) ?? [])
    .slice(0, 10);
  return { weakness, revision };
}
async function getCandidates(userId: string, examId: string) {
  const attempts = await prisma.examAttempt.findMany({
    where: { userId, examId, status: "SUBMITTED" },
    orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
    take: 20,
    select: {
      answers: {
        orderBy: { position: "asc" },
        select: {
          questionId: true,
          status: true,
          question: { select: { subjectId: true } },
        },
      },
    },
  });
  const answers = attempts.flatMap((a) => a.answers);
  const subjectIds = [
    ...new Set(
      answers
        .filter((a) => a.status !== "CORRECT")
        .map((a) => a.question.subjectId),
    ),
  ];
  const pool = subjectIds.length
    ? await loadReviewedPool(examId, {
        subjectIds,
        topicIds: [],
        difficulty: "ANY",
      })
    : [];
  return focusCandidates(answers, pool);
}
const paperSelect = {
  id: true,
  slot: true,
  title: true,
  status: true,
  questionIds: true,
  durationMinutes: true,
} as const;
type Paper = {
  id: string;
  status: string;
  questionIds: string[];
  durationMinutes: number;
  title: string;
};
function existing(kind: TrainingKind, p: Paper): Session {
  const done = p.status === "SUBMITTED";
  return {
    kind,
    title: titles[kind],
    detail: p.title,
    status: done
      ? "Completed"
      : p.status === "IN_PROGRESS"
        ? "In progress"
        : "Ready",
    count: p.questionIds.length,
    minutes: p.durationMinutes,
    href: "/app/daily/" + p.id + (done ? "/result" : ""),
  };
}
export async function getTrainingSessions(
  userId: string,
  exam: CandidateExam,
): Promise<Session[]> {
  const day = todayDate(),
    base = { userId, examId: exam.examId };
  const [papers, schedule, candidates] = await Promise.all([
    prisma.dailyExam.findMany({
      where: {
        ...base,
        OR: [{ scheduledDate: day }, { status: "IN_PROGRESS" }],
      },
      orderBy: [{ scheduledDate: "desc" }, { startedAt: "desc" }],
      select: paperSelect,
    }),
    getPaperSchedule(userId, exam, day),
    getCandidates(userId, exam.examId),
  ]);
  const regular = papers.filter((p) => p.slot >= 0 && p.slot < 1000);
  const next = schedule.find(
    (s) => !["SUBMITTED", "MISSED", "EXPIRED"].includes(s.status),
  );
  const paper =
    regular.find((p) => p.status === "IN_PROGRESS") ??
    regular.find(
      (p) =>
        p.slot === next?.slot && p.status === "SCHEDULED" && next?.available,
    ) ??
    (!next?.available
      ? regular.find((p) => p.status === "SUBMITTED")
      : undefined);
  const part = partForSlot(exam, day, next?.slot ?? 0);
  const daily: Session = paper
    ? existing("daily", paper)
    : {
        kind: "daily",
        title: titles.daily,
        detail: next?.available
          ? (part?.name ?? exam.shortName ?? exam.name)
          : next
            ? "Opens " + formatDateTime(next.startsAt) + " IST"
            : "Your scheduled sittings for today have ended.",
        status: next?.available ? "Ready" : "Upcoming",
        slot: next?.available ? next.slot : undefined,
        count: part?.totalQuestions ?? exam.totalQuestions,
        minutes: part?.durationMinutes ?? exam.durationMinutes,
      };
  if (daily.status === "Completed" && next)
    daily.detail +=
      " · Next sitting opens " + formatDateTime(next.startsAt) + " IST";
  const focused = (["weakness", "revision"] as const).map((kind): Session => {
    const saved = papers.find(
      (p) =>
        p.slot === slots[kind] &&
        ["IN_PROGRESS", "SCHEDULED", "SUBMITTED"].includes(p.status),
    );
    if (saved) return existing(kind, saved);
    const qs = candidates[kind];
    return {
      kind,
      title: titles[kind],
      detail: qs.length
        ? kind === "revision"
          ? "Retry your missed and skipped questions."
          : "Targeted practice in " + qs[0].subjectName + "."
        : kind === "revision"
          ? "Unlocks when a submitted paper has a missed or skipped question available to retry."
          : "Complete a paper to identify a subject that needs practice.",
      status: qs.length ? "Ready" : "Locked",
      count: qs.length || undefined,
      minutes: qs.length ? Math.max(3, Math.ceil(qs.length * 1.5)) : undefined,
    };
  });
  return [daily, ...focused];
}
export async function prepareFocusExam(
  userId: string,
  exam: CandidateExam,
  kind: FocusKind,
) {
  const day = todayDate(),
    slot = slots[kind],
    base = { userId, examId: exam.examId, slot };
  const candidates = await getCandidates(userId, exam.examId);
  return prisma.$transaction(async (tx) => {
    await lockAccount(tx, userId);
    if (
      !mockMonthlyActive(
        await tx.subscription.findUnique({ where: { userId } }),
      )
    )
      throw new SubscriptionRequired();
    if (
      !(await tx.candidateExamTarget.findFirst({
        where: { id: exam.targetId, userId, examId: exam.examId, active: true },
        select: { id: true },
      }))
    )
      return null;
    const current = await tx.dailyExam.findFirst({
      where: {
        ...base,
        OR: [{ scheduledDate: day }, { status: "IN_PROGRESS" }],
      },
      orderBy: { scheduledDate: "desc" },
      select: { id: true },
    });
    if (current) return current.id;
    const picks = candidates[kind].map((q) => ({
      questionId: q.questionId,
      section: q.subjectName,
      subject: q.subjectName,
      difficulty: q.difficulty,
      marks: q.marks > 0 ? q.marks : exam.positiveMarks,
      negativeMarks: q.negativeMarks,
    }));
    if (!picks.length) return null;
    const durationMinutes = Math.max(3, Math.ceil(picks.length * 1.5)),
      totalMarks = picks.reduce((sum, p) => sum + p.marks, 0);
    const paper = await tx.dailyExam.create({
      data: {
        ...base,
        scheduledDate: day,
        title: titles[kind] + " · " + (exam.shortName || exam.name),
        questionIds: picks.map((p) => p.questionId),
        totalMarks,
        negativeMarks: picks.reduce((sum, p) => sum + p.negativeMarks, 0),
        durationMinutes,
        configSnapshot: {
          mode: "CUSTOM_TEST",
          trainingKind: kind,
          officialTotal: picks.length,
          officialMarks: totalMarks,
          officialDurationMinutes: durationMinutes,
          durationMinutes,
          level: exam.level,
          examCode: exam.code,
          positiveMarks: exam.positiveMarks,
          negativeMarks: exam.negativeMarks,
          paper: picks,
          sectionCoverage: [],
        },
      },
      select: { id: true },
    });
    return paper.id;
  });
}
