import { singlePaperChoice } from "@/shared/paper-choices";
import { PREPARATION_MS } from "@/shared/daily-workload";
import { prisma } from "@/server/db";
import { supportsFullPaper } from "./patterns";
import { randomInt } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { frozenQuestions } from "./frozen-paper";
import { featureObject } from "./training-wallet";
import { partForSlot, type CandidateExam } from "./candidate";
import { sittingKey } from "./scheduled-sitting";
import { getPaperSchedule } from "./paper-schedule";
import { todayDate, localDateKey, formatDateTime } from "./utils";
import { lockAccount } from "./training-wallet";
import { paperQuote } from "./eva-inventory";
import { recentExamReview } from "./apex-history";
import { evaRevision } from "@/server/ai/eva-policy";

export type FocusKind = "weakness" | "revision";
export type TrainingKind = "daily" | FocusKind;
export type Session = {
  kind: TrainingKind;
  title: string;
  detail: string;
  status: "Ready" | "Ready to prepare" | "In progress" | "Completed" | "Upcoming" | "Preparing" | "Reschedule" | "Delayed" | "Locked";
  purchase?: { slot: number; day: string; key: string; cost: number; reviewed?:boolean };
  count?: number;
  minutes?: number;
  marks?: number;
  format?: string;
  href?: string;
  slot?: number;
  sourceId?: string;
  preparationStartedAt?: number;
};
const titles = {
  daily: "Daily Practice Exam",
  weakness: "Weakness Training",
  revision: "Revision Exam",
} as const;
export function focusQuestionIds(
  kind: FocusKind,
  ids: string[],
  wrong: Set<string>,
) {
  if (kind === "weakness") return ids.filter((id) => wrong.has(id));
  // Sattolo's shuffle gives a single cycle, so every question moves when there are at least two.
  const shuffled = [...ids];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = randomInt(i);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function focusMinutes(count: number, total: number, minutes: number) {
  return Math.max(1, Math.ceil((count / total) * minutes));
}

function submittedSource(
  db: Prisma.TransactionClient,
  userId: string,
  examId: string,
  sourceId?: string,
) {
  return db.examAttempt.findFirst({
    where: {
      userId,
      examId,
      status: "SUBMITTED",
      ...(sourceId ? { dailyExamId: sourceId } : {}),
      dailyExam: { slot: { gte: 0 } },
    },
    orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
    select: {
      correctCount: true,
      _count:{select:{answers:{where:{question:{type:{in:["DRAWING","WRITTEN"]}}}}}},
      dailyExam: {
        select: {
          id: true,
          title: true,
          durationMinutes: true,
          questionIds: true,
        },
      },
    },
  });
}

function sourceFilter(sourceId: string) {
  return { configSnapshot: { path: ["sourcePaperId"], equals: sourceId } };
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
  sourceId?: string,
): Promise<Session[]> {
  if (exam.waitingForResult) return [];
  let day = todayDate();
  const firstPossible = new Date(Date.now() + PREPARATION_MS);
  if (localDateKey(firstPossible) !== day.toISOString().slice(0,10)) {
    const tomorrow = new Date(localDateKey(firstPossible) + "T00:00:00Z");
    const upcoming = await getPaperSchedule(userId, exam, tomorrow);
    if (upcoming[0] && upcoming[0].startsAt <= firstPossible) day = tomorrow;
  }
  const base = { userId, examId: exam.examId };
  const [papers, schedule, source] = await Promise.all([
    prisma.dailyExam.findMany({
      where: {
        ...base,
        OR: [{ scheduledDate: day }, { status: "IN_PROGRESS" }],
      },
      orderBy: [{ scheduledDate: "desc" }, { startedAt: "desc" }],
      select: paperSelect,
    }),
    getPaperSchedule(userId, exam, day),
    submittedSource(prisma, userId, exam.examId, sourceId),
  ]);
  const regular = papers.filter((p) => p.slot >= 0 && p.slot < 1000);
  const next = schedule.find(
    (s) => !["SUBMITTED", "MISSED", "EXPIRED"].includes(s.status),
  );
  const paper =
    regular.find((p) => p.status === "IN_PROGRESS") ??
    regular.find(
      (p) =>
        p.slot === next?.slot && p.status === "SCHEDULED" && next?.available && next.hasPaper,
    ) ??
    (!next
      ? regular.find((p) => p.status === "SUBMITTED")
      : undefined);
  const part = partForSlot(exam, day, next?.slot ?? 0);
  const key = next && part && sittingKey(exam.targetId,localDateKey(day),next.slot,next.startsAt,exam.level,part);
  const batches=key && !paper ? await prisma.paperPreparation.findMany({where:{sittingKey:key},select:{state:true,written:true,quantity:true}}) : [];
  const checked=batches.reduce((total,batch)=>total+batch.written,0);
  const totalQuestions=batches.reduce((total,batch)=>total+batch.quantity,0);
  const complete=batches.length>0 && batches.every(j=>j.state==="ready");
  const delayed=batches.some(j=>j.state==="failed" || j.state==="superseded");
  const preparing=batches.length>0 && !complete && !delayed;
  const order = preparing && key ? await prisma.activityCharge.findUnique({
    where:{userId_operation:{userId,operation:"prepare/"+key}},select:{createdAt:true},
  }) : null;
  const canOpen=!!next?.available && complete;
  const purchase=key && part && supportsFullPaper(part,exam.code) && next && !batches.length && !next.hasPaper && next.status==="SCHEDULED" &&
    +next.startsAt<=Date.now()+PREPARATION_MS && (!next.slot || schedule[next.slot-1]?.status==="SUBMITTED")
    ? {key, day:localDateKey(day), slot:next.slot, ...await paperQuote(prisma,userId,exam,part,day,evaRevision()?(await recentExamReview(userId,exam.examId)).priorities.map(t=>t.title):[])} : undefined;
  const pendingFormat = part?.name ?? exam.name;
  const daily: Session = paper
    ? existing("daily", paper)
    : !supportsFullPaper(part, exam.code) ? {kind:"daily", title:titles.daily, status:"Locked", detail:!part && singlePaperChoice(exam.code) ? "Edit this dream in Dream Book and choose your "+(exam.code==="AISSEE"?"entrance class.":"exam subject.") : "EVA needs a verified official format for "+pendingFormat+" before preparing this paper. No credits have been spent."} : {
        kind: "daily",
        title: titles.daily,
        detail: purchase?.reviewed ? "Confirm " + purchase.cost + " credits. You’ll only pay when your full reviewed paper is delivered." :
          delayed ? "Preparation stopped. Check your wallet and choose a new start time." : preparing ? checked+" of "+totalQuestions+" questions are ready. We’ll let you know when your paper is complete." : purchase ? "Reserve " + purchase.cost + " credits to prepare this paper. Starting or resuming it is included." : next?.available
          ? "Your paper is ready."
          : next
            ? complete ? "Verified. Your paper opens at " + formatDateTime(next.startsAt) + " IST." : "Choose Prepare exam from " + formatDateTime(new Date(+next.startsAt - PREPARATION_MS)) + " IST."
            : "Your scheduled sittings for today have ended.",
        status: delayed ? "Delayed" : preparing ? "Preparing" : purchase ? "Ready to prepare" : canOpen ? "Ready" : "Upcoming",
        purchase,
        preparationStartedAt:order?.createdAt.getTime(),
        slot: canOpen ? next.slot : undefined,
        format: part.name,
        marks: part.totalMarks,
        count: part.totalQuestions,
        minutes: part.durationMinutes,
      };
  if (daily.status === "Completed" && next)
    daily.detail +=
      " · Next sitting opens " + formatDateTime(next.startsAt) + " IST";
  const previous = source?.dailyExam;
  const saved = previous
    ? await prisma.dailyExam.findMany({
        where: { ...base, ...sourceFilter(previous.id) },
        select: { ...paperSelect, configSnapshot: true },
      })
    : [];
  const focused = (["weakness", "revision"] as const).map((kind): Session => {
    const objectiveCount=previous && source ? previous.questionIds.length-source._count.answers : 0;
    const missed=source ? objectiveCount-source.correctCount : 0;
    const found = saved.find(
      (row) => featureObject(row.configSnapshot).trainingKind === kind && (kind === "revision" || row.questionIds.length === missed || row.status === "IN_PROGRESS"),
    );
    if (found) return existing(kind, found);
    const count =
      kind === "weakness"
        ? missed
        : objectiveCount;
    return {
      kind,
      title: titles[kind],
      status: count ? "Ready" : "Locked",
      sourceId: previous?.id,
      count: count || undefined,
      minutes:
        count && previous
          ? focusMinutes(
              count,
              previous.questionIds.length,
              previous.durationMinutes,
            )
          : undefined,
      detail: !previous
        ? "Submit a practice exam to unlock this session."
        : kind === "weakness"
          ? count
            ? "Retry incorrect or unanswered objective questions from " + previous.title + "."
            : "You answered every question correctly in " + previous.title + "."
          : "Repeat the objective questions from " +
            previous.title +
            (count === 1 ? "." : " in a new question order."),
    };
  });
  return [daily, ...focused];
}
export async function prepareFocusExam(
  userId: string,
  exam: CandidateExam,
  kind: FocusKind,
  sourceId: string,
) {
  return prisma.$transaction(async (tx) => {
    await lockAccount(tx, userId);
    const base = { userId, examId: exam.examId };
    if (
      !sourceId ||
      !(await tx.candidateExamTarget.count({
        where: { ...base, id: exam.targetId, active: true },
      }))
    )
      return null;
    const source = await submittedSource(tx, userId, exam.examId, sourceId);
    if (!source) return null;
    const candidates = await tx.dailyExam.findMany({
      where: {
        ...base,
        ...sourceFilter(sourceId),
        AND: [{ configSnapshot: { path: ["trainingKind"], equals: kind } }],
      },
      select: { id: true, status: true, questionIds: true },
    });
    const missed = source.dailyExam.questionIds.length - source._count.answers - source.correctCount;
    const saved = candidates.find(p => kind === "revision" || p.questionIds.length === missed || p.status === "IN_PROGRESS");
    if (saved) return saved.id;
    const original = await tx.dailyExam.findUniqueOrThrow({
      where: { id: sourceId },
      include: {
        attempt: {
          select: {
            answers: {
              where: { status: "CORRECT" },
              select: { questionId: true },
            },
          },
        },
      },
    });
    const correct = new Set(original.attempt?.answers.map((a) => a.questionId));
    const contents = await frozenQuestions(original, tx);
    const objective=contents.filter(q=>q.type!=="DRAWING" && q.type!=="WRITTEN").map(q=>q.id);
    const wrong = new Set(objective.filter(id => !correct.has(id)));
    const ids = focusQuestionIds(kind, objective, wrong);
    if (!ids.length) return null;
    const byId = new Map(contents.map((q) => [q.id, q]));
    const snapshot = featureObject(original.configSnapshot);
    const weights = new Map(
      (Array.isArray(snapshot.paper) ? snapshot.paper : [])
        .map(featureObject)
        .map((q) => [q.questionId, q]),
    );
    const links = await tx.questionExam.findMany({
      where: { examId: exam.examId, questionId: { in: ids } },
      select: { questionId: true, marks: true, negativeMarks: true },
    });
    const byWeight = new Map(links.map((q) => [q.questionId, q]));
    const paper = ids.map((questionId) => {
      const weight = weights.get(questionId),
        link = byWeight.get(questionId);
      return {
        questionId,
        ...(weight?.partialCredit===true ? {partialCredit:true} : {}),
        ...(weight?.qualifyingOnly===true ? {qualifyingOnly:true} : {}),
        section: String(weight?.section ?? byId.get(questionId)!.subject.name),
        marks:
          Number(weight?.marks) > 0
            ? Number(weight!.marks)
            : Number(link?.marks ?? 4),
        negativeMarks: Number(
          weight?.negativeMarks ?? link?.negativeMarks ?? 1,
        ),
      };
    });
    const day = todayDate(),
      lowest = await tx.dailyExam.aggregate({
        where: { ...base, scheduledDate: day },
        _min: { slot: true },
      });
    const durationMinutes = focusMinutes(
      ids.length,
      original.questionIds.length,
      original.durationMinutes,
    );
    const totalMarks = paper.reduce((sum, q) => q.qualifyingOnly ? sum : sum + q.marks, 0);
    const created = await tx.dailyExam.create({
      data: {
        ...base,
        scheduledDate: day,
        slot: Math.min(-12, lowest._min.slot ?? 0) - 1,
        title: titles[kind] + " · " + original.title,
        questionIds: ids,
        durationMinutes,
        totalMarks,
        negativeMarks: paper.reduce((sum, q) => sum + q.negativeMarks, 0),
        configSnapshot: {
          mode: "CUSTOM_TEST",
          trainingKind: kind,
          sourcePaperId: sourceId,
          officialTotal: ids.length,
          level: exam.level,
          examCode: exam.code,
          officialMarks: totalMarks,
          officialDurationMinutes: durationMinutes,
          paper,
          sectionCoverage: [],
        },
        frozenPaper: { create: { questions: ids.map((id) => byId.get(id)!) } },
      },
      select: { id: true },
    });
    return created.id;
  });
}
