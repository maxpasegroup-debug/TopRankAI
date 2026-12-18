import { frozenQuestions } from "./frozen-paper";
import { StudyMessage } from "./public-message";
import { prisma } from "@/server/db";
import { type CandidateExam } from "./candidate";
import { addDays, formatDate, toNumber, todayDate } from "./utils";
import { lockAccount, chargeActivity, balance, featureObject } from "./training-wallet";
import { eligibleQuestionFilter, selectedCategories } from "./learning-check";
import { approvedInventory } from "@/server/question/authoring";
import { recentExamReview } from "./apex-history";
import { practicePrices, type PracticeSize } from "@/shared/eva-training";
import { evaRevision } from "@/server/ai/eva-policy";
import { CUSTOM_TEST_MAX_QUESTIONS, CUSTOM_TEST_MIN_QUESTIONS } from "@/shared/pro";

export type CustomDifficulty = "ANY" | "EASY" | "MEDIUM" | "HARD";

export type CustomTestInput = {
  subjectIds: string[];
  topicIds: string[];
  difficulty: CustomDifficulty;
  count: number;
  minutes: number;
};

export type CustomTestOptions = {
  subjects: { id: string; name: string; count: number }[];
  topics: { id: string; title: string; subject: string; count: number }[];
  difficulties: Record<Exclude<CustomDifficulty, "ANY">, number>;
  total: number;
  maxQuestions: number;
};

const CUSTOM_SLOT_BASE = 1000;

function fingerprint(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ").replace(/[^\p{L}\p{N} ]+/gu, "");
}

function hashValue(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

type PoolRow = {
  questionId: string;
  marks: number;
  negativeMarks: number;
  subjectId: string;
  subjectName: string;
  topicId: string | null;
  topicTitle: string | null;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  text: string;
};

export async function loadReviewedPool(examId: string, input?: Pick<CustomTestInput, "subjectIds" | "topicIds" | "difficulty">, target?:CandidateExam) {
  const rows = await prisma.questionExam.findMany({
    where: {
      examId,
      category:selectedCategories(target),
      status: "PUBLISHED",
      active: true,
      question: {
        ...(evaRevision()?eligibleQuestionFilter():{}),
        status: "PUBLISHED",
        active: true,
        reviewStatus: "REVIEWED",
        ...(input?.subjectIds.length ? { subjectId: { in: input.subjectIds } } : {}),
        ...(input && input.difficulty !== "ANY" ? { difficulty: input.difficulty } : {}),
        ...(input?.topicIds.length ? { topicId: { in: input.topicIds } } : {}),
      },
    },
    select: {
      questionId: true,
      marks: true,
      negativeMarks: true,
      question: {
        select: {
          text: true,
          syllabusRef:true,
          options:{where:{active:true},select:{isCorrect:true,text:true}},
          difficulty: true,
          subjectId: true,
          topicId: true,
          subject: { select: { name: true } },
          topic: { select: { title: true } },
        },
      },
    },
  });
  const seen = new Set<string>();
  const pool: PoolRow[] = [];
  const approved=evaRevision()?await approvedInventory(prisma,rows.map(r=>r.questionId)):null;
  for (const row of rows) {
    if(approved && !approved.has(row.questionId)) continue;
    if(evaRevision() && (row.question.options.filter(o=>o.isCorrect).length!==1 || row.question.options.some(o=>!o.text.trim()))) continue;
    const key = fingerprint(row.question.text);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    pool.push({
      questionId: row.questionId,
      marks: toNumber(row.marks),
      negativeMarks: toNumber(row.negativeMarks),
      subjectId: row.question.subjectId,
      subjectName: row.question.subject.name,
      topicId: row.question.topicId,
      topicTitle: row.question.topic?.title ?? row.question.syllabusRef ?? null,
      difficulty: row.question.difficulty,
      text: row.question.text,
    });
  }
  return pool;
}

export async function getCustomTestOptions(userId: string, exam: CandidateExam): Promise<CustomTestOptions> {
  const pool = await loadReviewedPool(exam.examId,undefined,exam);
  const subjectMap = new Map<string, { id: string; name: string; count: number }>();
  const topicMap = new Map<string, { id: string; title: string; subject: string; count: number }>();
  const difficulties = { EASY: 0, MEDIUM: 0, HARD: 0 };
  for (const row of pool) {
    const subject = subjectMap.get(row.subjectId) ?? { id: row.subjectId, name: row.subjectName, count: 0 };
    subject.count += 1;
    subjectMap.set(row.subjectId, subject);
    difficulties[row.difficulty] += 1;
    if (row.topicId && row.topicTitle) {
      const topic = topicMap.get(row.topicId) ?? { id: row.topicId, title: row.topicTitle, subject: row.subjectName, count: 0 };
      topic.count += 1;
      topicMap.set(row.topicId, topic);
    }
  }
  return {
    subjects: [...subjectMap.values()].sort((left, right) => right.count - left.count || left.name.localeCompare(right.name)),
    topics: [...topicMap.values()].sort((left, right) => right.count - left.count || left.title.localeCompare(right.title)),
    difficulties,
    total: pool.length,
    maxQuestions: Math.min(CUSTOM_TEST_MAX_QUESTIONS, pool.length),
  };
}

export async function createCustomTest(userId: string, exam: CandidateExam, input: CustomTestInput,
  offer?:{operation:string;topic?:string;count:PracticeSize}) {
  const today = todayDate();
  const usedToday = await prisma.dailyExam.count({
    where: { userId, examId: exam.examId, scheduledDate: today, slot: { gte: CUSTOM_SLOT_BASE } },
  });
  let pool = await loadReviewedPool(exam.examId, input,exam);
  if(offer?.topic) {
    const topic=fingerprint(offer.topic);
    pool=pool.filter(row=>[row.topicTitle,row.subjectName].some(name=>name && fingerprint(name)===topic));
  }
  if (!pool.length) {
    throw new StudyMessage("No reviewed questions match that filter yet. Try another subject or difficulty.");
  }
  const count = offer?.count ?? clamp(Math.floor(input.count), CUSTOM_TEST_MIN_QUESTIONS, Math.min(CUSTOM_TEST_MAX_QUESTIONS, pool.length));
  if (pool.length < 5) {
    throw new StudyMessage(`Only ${pool.length} reviewed question${pool.length === 1 ? "" : "s"} match that filter. A custom test needs at least 5.`);
  }

  const recentPapers = await prisma.dailyExam.findMany({
    where: { userId, examId: exam.examId, scheduledDate: { gte: addDays(today, -30) } },
    select: { questionIds: true },
  });
  const seen = new Set(recentPapers.flatMap((paper) => paper.questionIds));
  const priority=offer ? (await recentExamReview(userId,exam.examId)).priorities.map(t=>t.title) : [];
  if(offer){
    const recent=await prisma.dailyExam.findMany({where:{userId,examId:exam.examId,scheduledDate:{gte:addDays(today,-7)}},select:{questionIds:true}});
    const blocked=new Set(recent.flatMap(p=>p.questionIds));
    pool=pool.filter(row=>!blocked.has(row.questionId));
    if(pool.length<count) throw new StudyMessage("There aren’t enough reviewed questions for this session. No credits were spent.");
  }
  const seed = `${userId}:${exam.examId}:${today.toISOString()}:${usedToday}:${count}`;
  const ordered = [...pool].sort((left, right) => {
    const leftSeen = seen.has(left.questionId) ? 1 : 0;
    const rightSeen = seen.has(right.questionId) ? 1 : 0;
    if (leftSeen !== rightSeen) return leftSeen - rightSeen;
    if(offer){
      const goal=exam.level==="BEGINNER"?"EASY":exam.level==="INTERMEDIATE"?"MEDIUM":"HARD";
      const score=(row:PoolRow)=>Number(priority.includes(row.topicTitle??""))*2+Number(row.difficulty===goal);
      if(score(left)!==score(right)) return score(right)-score(left);
    }
    return hashValue(`${seed}:${left.questionId}`) - hashValue(`${seed}:${right.questionId}`) || left.questionId.localeCompare(right.questionId);
  });
  // Round robin across topics so the highest priority topic cannot crowd out the rest.
  const occurrences=new Map<string,number>();
  const ranked=ordered.map(row=>{
    const key=row.topicId??row.topicTitle??row.subjectId, round=occurrences.get(key)??0;
    occurrences.set(key,round+1);
    return {row,round};
  });
  if(offer) ranked.sort((a,b)=>a.round-b.round);
  const picks = ranked.slice(0, count).map(({row}) => ({
    questionId: row.questionId,
    section: row.subjectName,
    marks: row.marks > 0 ? row.marks : exam.positiveMarks,
    negativeMarks: row.negativeMarks >= 0 ? row.negativeMarks : exam.negativeMarks,
    subject: row.subjectName,
    difficulty: row.difficulty,
  }));
  const totalMarks = picks.reduce((sum, item) => sum + item.marks, 0);
  const penaltyMarks = picks.reduce((sum, item) => sum + item.negativeMarks, 0);
  const minutes = clamp(Math.round(input.minutes), 5, 180);

  const created = await prisma.$transaction(async tx => {
    await lockAccount(tx, userId);
    if(evaRevision() && (await approvedInventory(tx,picks.map(q=>q.questionId))).size!==count)
      throw new StudyMessage("Your practice set needs a fresh review. No credits were spent.");
    if(offer){
      const existing=await tx.activityCharge.findUnique({where:{userId_operation:{userId,operation:offer.operation}}});
      const id=featureObject(existing?.paperDebit).paperId;
      if(typeof id==="string") return {id};
      if(!balance(await tx.subscription.findUnique({where:{userId}})).current) throw new StudyMessage("Reopen your plan to continue.");
      const valid=await tx.question.count({where:{...eligibleQuestionFilter(),id:{in:picks.map(q=>q.questionId)},exams:{some:{examId:exam.examId,status:"PUBLISHED",active:true}}}});
      if(valid!==count || await tx.dailyExam.count({where:{userId,examId:exam.examId,scheduledDate:{gte:addDays(today,-7)},questionIds:{hasSome:picks.map(q=>q.questionId)}}}))
        throw new StudyMessage("Your practice set changed. Ask EVA for another session.");
    }
    const maxSlot = await tx.dailyExam.aggregate({
      where: { userId, examId: exam.examId, scheduledDate: today, slot: { gte: CUSTOM_SLOT_BASE } },
      _max: { slot: true },
    });
    const slot = Math.max(CUSTOM_SLOT_BASE - 1, maxSlot._max.slot ?? CUSTOM_SLOT_BASE - 1) + 1;

    const paper = await tx.dailyExam.create({
      data: {
        userId,
        examId: exam.examId,
        scheduledDate: today,
        slot,
        title: `${exam.shortName ?? exam.name} custom test ${slot - CUSTOM_SLOT_BASE + 1} · ${formatDate(today, { day: "numeric", month: "short" })}`,
        status: "SCHEDULED",
        questionIds: picks.map((item) => item.questionId),
        configSnapshot: {
          mode: "CUSTOM_TEST",
          ...(offer?{preparationPaid:true}:{}),
          officialTotal: picks.length,
          officialMarks: Math.round(totalMarks * 100) / 100,
          officialDurationMinutes: minutes,
          sectionCoverage: [],
          level: exam.level,
          durationMinutes: minutes,
          positiveMarks: exam.positiveMarks,
          negativeMarks: exam.negativeMarks,
          examCode: exam.code,
          partCode: exam.part?.code ?? null,
          partName: exam.part?.name ?? null,
          paper: picks,
          custom: {
            subjects: [...new Set(picks.map((item) => item.subject))],
            topics: input.topicIds,
            difficulty: input.difficulty,
            requested: input.count,
          },
        },
        durationMinutes: minutes,
        totalMarks,
        negativeMarks: penaltyMarks,
        aiGeneratedCount: 0,
      },
    });
    if(evaRevision()) await frozenQuestions(paper,tx);
    if(offer){
      const debit=await chargeActivity(tx,userId,offer.operation,practicePrices[offer.count]);
      if(!debit) throw new StudyMessage("This activity has already been delivered.");
      await tx.activityCharge.update({where:{userId_operation:{userId,operation:offer.operation}},data:{paperDebit:{paperId:paper.id},examId:exam.examId}});
    }
    await tx.notification.create({data:{userId,type:"DAILY_EXAM",title:"Your custom test is ready",
      body:picks.length + " questions · " + minutes + " minutes.",href:"/app/practice"}});
    return paper;
  });

  return { id: created.id, count: picks.length, requested: input.count, minutes, totalMarks };
}

export async function listCustomTests(userId: string, examId: string) {
  return prisma.dailyExam.findMany({
    where: { userId, examId, slot: { gte: CUSTOM_SLOT_BASE } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 15,
    include: {
      attempt: { select: { id: true, status: true, obtainedMarks: true, totalMarks: true, accuracy: true, submittedAt: true } },
    },
  });
}
