import { StudyMessage } from "./public-message";
import { dailyPaperCost } from "@/shared/activity-prices";
import { paperPrice } from "./eva-inventory";
import { TrainingAllowanceError } from "./ai-quota";
import { approvedInventory } from "@/server/question/authoring";
import { evaRevision } from "@/server/ai/eva-policy";
import { chargeActivity, featureObject, settlePreparation } from "./training-wallet";
import { frozenQuestions } from "./frozen-paper";
import { attemptAnswerSchema as answerSchema } from "./validation";
import { evaluateResponse } from "@/server/ai/open-response";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { fallbackFeedback, type ExamFeedback } from "@/server/ai/tasks";
import { after } from "next/server";
import { aiConfiguration } from "@/server/env";
import { finishExamFeedback, isExamFeedbackPending } from "./exam-feedback";
import { EXAM_BREAK_MINUTES } from "@/shared/daily-workload";
import { partForSlot } from "./candidate";
import { lockAccount } from "./training-wallet";
import { officialSyllabus } from "./official-syllabus";
import { sittingKey } from "./scheduled-sitting";
import { getPaperSchedule, checkPaperSlot } from "./paper-schedule";
import { getCandidateExams, type CandidateExam } from "./candidate";
import { notify } from "./notifications";
import { questionQuotas, matchesOfficialPaper, supportsFullPaper, type PatternPart, type PatternSection } from "./patterns";
import { addDays, formatDate, formatDateTime, localDateKey, percent, todayDate, toNumber } from "./utils";

import { activeBlock, mergeBlock } from "./paper-clock";
type Breakdown = Record<string, { total: number; correct: number; incorrect: number; unanswered: number; marks: number }>;

export type PaperMode = "FULL_MOCK" | "PRACTICE_SET" | "CUSTOM_TEST";

export type PaperMeta = {
  mode: PaperMode;
  trainingLabel?: string;
  officialTotal: number;
  officialMarks: number;
  officialDurationMinutes: number;
  sectionCoverage: { name: string; required: number; selected: number }[];
};

type PaperPlanQuestion = { openResponse?:boolean; partialCredit?:boolean; qualifyingOnly?:boolean; questionId: string; section: string | null; marks: number; negativeMarks: number };

type PoolItem = {
  questionId: string;
  subjectCode: string | null;
  type?: string;
  category?: string | null;
  fresh?: boolean;
  marks: number;
  negativeMarks: number;
  text: string;
};

export type TopicRow = {
  id: string;
  title: string;
  description: string | null;
  chapter: { title: string; unit: { title: string; subjectId: string } };
};

const TOPIC_STOP_WORDS = new Set([
  "choose", "correct", "following", "which", "what", "find", "this", "that", "with", "from",
  "have", "were", "will", "would", "could", "should", "most", "closest", "means", "meaning",
  "question", "answer", "option", "options", "given", "below", "above", "about", "into",
]);

/** Small phrase map that turns common question wording into a syllabus title. */
const TOPIC_HINTS: { match: RegExp; titles: string[] }[] = [
  { match: /\bantonym/i, titles: ["antonym"] },
  { match: /\bsynonym|closest in meaning|nearest in meaning/i, titles: ["synonym"] },
  { match: /\bidiom/i, titles: ["idiom"] },
  { match: /\bverb|agreement|subject-verb/i, titles: ["agreement"] },
  { match: /\bpreposition/i, titles: ["preposition"] },
  { match: /\barticle\b/i, titles: ["article"] },
  { match: /\bseries|sequence/i, titles: ["series"] },
  { match: /\bcod(e|ed|ing)\b/i, titles: ["coding"] },
  { match: /\bconclusion|syllogism|statement/i, titles: ["conclusion", "syllogism"] },
  { match: /\bcompound interest/i, titles: ["compound interest"] },
  { match: /\bsimple interest/i, titles: ["simple interest"] },
  { match: /\binterest/i, titles: ["interest"] },
  { match: /\baverage/i, titles: ["average"] },
  { match: /\bratio|proportion/i, titles: ["ratio", "proportion"] },
  { match: /\bspeed|km\/h|metre|meter/i, titles: ["speed"] },
  { match: /\bpercent|%/i, titles: ["percentage"] },
  { match: /\bprofit|loss/i, titles: ["profit", "loss"] },
  { match: /\bdiscount/i, titles: ["discount"] },
  { match: /\bprobab/i, titles: ["probability"] },
  { match: /\btriangle/i, titles: ["triangle"] },
  { match: /\bcircle/i, titles: ["circle"] },
  { match: /\bvolume/i, titles: ["volume"] },
  { match: /\bequation/i, titles: ["equation"] },
  { match: /\bpipe|cistern/i, titles: ["pipe", "cistern"] },
  { match: /\bboat|stream/i, titles: ["boat", "stream"] },
  { match: /\barrange|seating/i, titles: ["arrangement"] },
  { match: /\bblood relation/i, titles: ["blood relation"] },
  { match: /\bwork rate|working together|finish a task|days? to (finish|complete)/i, titles: ["work"] },
  { match: /\brepo rate|monetary policy|reserve bank/i, titles: ["reserve bank", "monetary policy"] },
  { match: /\bconstituent assembly/i, titles: ["preamble", "parliament"] },
  { match: /\bright to life|fundamental right|constitution/i, titles: ["fundamental rights", "preamble"] },
  { match: /\bgreenhouse/i, titles: ["greenhouse"] },
  { match: /\bmoles?\b|molar mass|avogadro/i, titles: ["mole"] },
  { match: /\boxidation (state|number)|redox|permanganate|kmno4/i, titles: ["redox", "oxidation"] },
];

function topicTokens(value: string) {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 4 && !TOPIC_STOP_WORDS.has(word));
}

function scoreTopic(questionText: string, topic: TopicRow) {
  const lower = questionText.toLowerCase();
  const titleLower = topic.title.toLowerCase();
  const questionTokens = new Set(topicTokens(questionText));
  let score = 0;

  if (titleLower.length >= 4 && lower.includes(titleLower)) score += 8;
  for (const hint of TOPIC_HINTS) {
    if (hint.match.test(lower) && hint.titles.some((fragment) => titleLower.includes(fragment))) score += 10;
  }

  for (const token of topicTokens(topic.title)) {
    if (questionTokens.has(token)) {
      score += 3;
      continue;
    }
    for (const questionToken of questionTokens) {
      if (questionToken.length >= 5 && token.length >= 5 &&
        (questionToken.startsWith(token.slice(0, 5)) || token.startsWith(questionToken.slice(0, 5)))) {
        score += 1;
        break;
      }
    }
  }

  return score;
}

/**
 * Seeds and imported questions are not always linked to a syllabus topic. The
 * result page must still point a candidate at the syllabus behind a question,
 * so this picks the best-scoring topic in the same subject. It returns null
 * rather than inventing a link when nothing matches.
 */
export function pickTopic(questionText: string, subjectId: string | null, index: Map<string, TopicRow[]>) {
  if (!subjectId) return null;
  const candidates = index.get(subjectId) ?? [];
  let best: TopicRow | null = null;
  let bestScore = 0;
  for (const topic of candidates) {
    const score = scoreTopic(questionText, topic);
    if (score > bestScore) {
      best = topic;
      bestScore = score;
    }
  }
  return bestScore >= 3 ? best : null;
}

export async function loadTopicIndex(examId: string, subjectIds: string[]) {
  const index = new Map<string, TopicRow[]>();
  if (!subjectIds.length) return index;
  const rows = await prisma.syllabusTopic.findMany({
    where: { active: true, chapter: { unit: { examId, subjectId: { in: subjectIds } } } },
    orderBy: [{ order: "asc" }, { title: "asc" }],
    select: {
      id: true,
      title: true,
      description: true,
      chapter: { select: { title: true, unit: { select: { title: true, subjectId: true } } } },
    },
  });
  for (const row of rows) {
    const key = row.chapter.unit.subjectId;
    const list = index.get(key) ?? [];
    list.push(row);
    index.set(key, list);
  }
  return index;
}

function asNumber(value: unknown, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** Reads the mode/pattern facts stored with a paper, tolerating older rows. */
export function readPaperMeta(snapshot: unknown): PaperMeta | null {
  if (!snapshot || typeof snapshot !== "object") return null;
  const raw = snapshot as Record<string, unknown>;
  const mode = raw.mode === "FULL_MOCK" ? "FULL_MOCK" : raw.mode === "PRACTICE_SET" ? "PRACTICE_SET" : raw.mode === "CUSTOM_TEST" ? "CUSTOM_TEST" : null;
  if (!mode) return null;
  const coverage = Array.isArray(raw.sectionCoverage)
    ? raw.sectionCoverage.flatMap((entry) => {
        if (!entry || typeof entry !== "object") return [];
        const row = entry as Record<string, unknown>;
        if (typeof row.name !== "string") return [];
        return [{ name: row.name, required: asNumber(row.required), selected: asNumber(row.selected) }];
      })
    : [];
  return {
    mode,
    ...(raw.trainingKind === "revision" ? { trainingLabel: "Revision Exam" } : raw.trainingKind === "weakness" ? { trainingLabel: "Weakness Training" } : {}),
    officialTotal: asNumber(raw.officialTotal),
    officialMarks: asNumber(raw.officialMarks),
    officialDurationMinutes: asNumber(raw.officialDurationMinutes),
    sectionCoverage: coverage,
  };
}

/** Custom tests are outside the daily schedule, so slot checks do not apply. */
export function isCustomPaper(snapshot: unknown) {
  return Boolean(snapshot && typeof snapshot === "object" && (snapshot as Record<string, unknown>).mode === "CUSTOM_TEST");
}

export function readPaperQuestions(snapshot: unknown): PaperPlanQuestion[] {
  if (!snapshot || typeof snapshot !== "object") return [];
  const raw = snapshot as Record<string, unknown>;
  if (!Array.isArray(raw.paper)) return [];
  return raw.paper.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const row = entry as Record<string, unknown>;
    if (typeof row.questionId !== "string") return [];
    return [{
      questionId: row.questionId,
      section: typeof row.section === "string" ? row.section : null,
      marks: asNumber(row.marks),
      negativeMarks: asNumber(row.negativeMarks),
      ...(row.openResponse===true ? {openResponse:true} : {}),
      ...(row.partialCredit===true ? {partialCredit:true} : {}),
      ...(row.qualifyingOnly===true ? {qualifyingOnly:true} : {}),
    }];
  });
}

export function paperMarkingRules(snapshot: unknown) {
  const rules = new Map<string, {sections:Set<string>; marks:number; penalty:number; openResponse:boolean}>();
  for (const q of readPaperQuestions(snapshot)) {
    const key = q.marks + "/" + q.negativeMarks + "/" + !!q.openResponse;
    const group = rules.get(key) ?? {sections:new Set<string>(), marks:q.marks, penalty:q.negativeMarks,openResponse:!!q.openResponse};
    if (q.section) group.sections.add(q.section);
    rules.set(key, group);
  }
  return Array.from(rules.values(), g => ({
    section:Array.from(g.sections).join(", "), marks:Number(g.marks.toFixed(3)),
    penalty:Math.abs(g.penalty-g.marks/4)<.00001 ? "¼ of the question’s marks" : Math.abs(g.penalty - g.marks / 3) < .00001 ? "⅓ of the question’s marks" : String(Number(g.penalty.toFixed(3))),
    hasPenalty:g.penalty>0,openResponse:g.openResponse,
  }));
}

/**
 * Two rows can hold the same question text under different IDs (imports and
 * authoring runs both create rows). The paper must never show one stem twice,
 * so the selector de-duplicates on normalized content as well as on ID.
 */
function contentFingerprint(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ").replace(/[^\p{L}\p{N} ]+/gu, "");
}

function selectPaperQuestions(pool: PoolItem[], part: PatternPart, recent: Set<string>, repeatLimit: number) {
  const used = new Set<string>();
  const usedContent = new Set<string>();
  const picks: PaperPlanQuestion[] = [];
  const coverage: PaperMeta["sectionCoverage"] = [];
  let repeats = 0;
  const isNew = (item: PoolItem) => {
    if (used.has(item.questionId)) return false;
    const fingerprint = contentFingerprint(item.text);
    return fingerprint.length > 0 && !usedContent.has(fingerprint);
  };
  const take = (item: PoolItem, sectionName: string | null, section?: PatternSection) => {
    const marks = section?.marksPerQuestion ?? item.marks;
    const negativeMarks = section?.negativeMarks ?? item.negativeMarks;
    if (recent.has(item.questionId)) repeats++;
    used.add(item.questionId);
    usedContent.add(contentFingerprint(item.text));
    picks.push({
      questionId: item.questionId,
      section: sectionName,
      ...(section?.response ? {openResponse:true} : {}),
      ...(section?.partialCredit ? {partialCredit:true} : {}),
      ...(section?.qualifyingOnly ? {qualifyingOnly:true} : {}),
      marks,
      negativeMarks,
    });
  };

  for (const section of part.sections) {
    let taken = 0;
    for (const [kind, quota] of questionQuotas(section)) {
      let count = 0;
      for (const item of pool) {
        if (count >= quota) break;
        if (!isNew(item) || item.subjectCode !== section.subjectCode || item.type !== kind) continue;
        if (part.sections.some(other => other !== section && other.subjectCode === section.subjectCode) && item.category !== section.name) continue;
        if (recent.has(item.questionId) && repeats >= repeatLimit) continue;
        take(item, section.name, section);
        count++;
        taken++;
      }
    }
    coverage.push({name:section.name, required:section.questionCount, selected:taken});
  }
  return { picks, coverage };
}

async function buildDailyPaper(input: {
  userId: string;
  exam: CandidateExam;
  part: PatternPart | null;
  pool: PoolItem[];
  today: Date;
  slot: number;
}) {
  const { userId, exam, part, pool, today } = input;
  if (!supportsFullPaper(part, exam.code)) throw new StudyMessage("The official format and marking rules for this paper are awaiting verification.");
  const officialTotal = part.totalQuestions;
  const officialDuration = part.durationMinutes;
  const officialMarksTotal = part.totalMarks;
  const cutoff = addDays(today, -7);
  const recentPapers = await prisma.dailyExam.findMany({
    where: { userId, examId: exam.examId, scheduledDate: { gte: addDays(today, -14), lte: today } },
    select: { questionIds: true, scheduledDate: true },
  });
  const blocked = new Set(recentPapers.filter(p => p.scheduledDate >= cutoff).flatMap(p => p.questionIds));
  const recent = new Set(recentPapers.flatMap(p => p.questionIds));
  const seed = hashValue(`${today.toISOString().slice(0, 10)}:${userId}:${exam.code}:${part?.code ?? "default"}:${input.slot}`);
  const ordered = pool.filter(q => !blocked.has(q.questionId)).sort((left, right) => {
    const leftSeen = recent.has(left.questionId) ? 1 : 0;
    const rightSeen = recent.has(right.questionId) ? 1 : 0;
    if (leftSeen !== rightSeen) return leftSeen - rightSeen;
    if (!!left.fresh !== !!right.fresh) return left.fresh ? -1 : 1;
    return hashValue(`${seed}:${left.questionId}`) - hashValue(`${seed}:${right.questionId}`) || left.questionId.localeCompare(right.questionId);
  });

  const { picks, coverage } = selectPaperQuestions(ordered, part, recent, Math.floor(officialTotal / 5));
  if (picks.length !== officialTotal || coverage.some(s => s.selected !== s.required)) {
    throw new StudyMessage("Your full paper is still being prepared. Every official section must be complete before it can open.");
  }
  const mode = "FULL_MOCK" as const;
  const durationMinutes = officialDuration;
  const marksTotal = picks.reduce((sum, item) => item.qualifyingOnly ? sum : sum + item.marks, 0);
  const penaltyTotal = picks.reduce((sum, item) => sum + item.negativeMarks, 0);

  return {
    mode,
    picks,
    coverage,
    durationMinutes,
    marksTotal,
    penaltyTotal,
    meta: {
      mode,
      officialTotal,
      officialMarks: Math.round(officialMarksTotal * 100) / 100,
      officialDurationMinutes: officialDuration,
      sectionCoverage: coverage,
    } satisfies PaperMeta,
  };
}


function hashValue(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function addToBreakdown(bucket: Breakdown, key: string, status: "CORRECT" | "INCORRECT" | "UNANSWERED" | "EVALUATED", marks: number) {
  const row = bucket[key] ?? { total: 0, correct: 0, incorrect: 0, unanswered: 0, marks: 0 };
  row.total += 1;
  row.marks += marks;
  if (status === "CORRECT") row.correct += 1;
  else if (status === "INCORRECT") row.incorrect += 1;
  else if (status==="UNANSWERED") row.unanswered += 1;
  bucket[key] = row;
}

function parseNumericAnswer(value: string) {
  // Accept a trailing unit or symbol after the number: "3", "3 A" and "3A"
  // are the same answer. A remainder that still contains digits (for example
  // "3/4" or "3^2") is not treated as a unit.
  const cleaned = value.trim().replace(/,/g, "").replace(/[−–]/g, "-");
  const match = cleaned.match(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/);
  if (!match) return null;
  if (/\d/.test(cleaned.slice(match[0].length))) return null;
  const parsed = Number(match[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

export function gradeAnswer(question: {
  type: string;
  numericalAnswer: string | null;
  options: { id: string; isCorrect: boolean }[];
}, selected: string[]) {
  const correctOptions = question.options.filter((option) => option.isCorrect);
  let status: "CORRECT" | "INCORRECT" | "UNANSWERED" = "UNANSWERED";

  if (!selected.length) {
    status = "UNANSWERED";
  } else if (question.type === "NUMERICAL") {
    status = numericEqual(selected[0], question.numericalAnswer) ? "CORRECT" : "INCORRECT";
  } else {
    const selectedSet = new Set(selected);
    const correctSet = new Set(correctOptions.map((option) => option.id));
    const same = selectedSet.size === correctSet.size && [...selectedSet].every((id) => correctSet.has(id));
    status = same ? "CORRECT" : "INCORRECT";
  }
  return status;
}

// JEE Advanced 2026 section 2 gives one mark per correct selection on a
// strict subset. An extra incorrect choice forfeits all partial credit.
export function subsetCredit(options:{id:string;isCorrect:boolean}[], selected:string[]) {
  const correct = new Set(options.filter(o=>o.isCorrect).map(o=>o.id));
  const picked = new Set(selected);
  return picked.size < correct.size && [...picked].every(id=>correct.has(id)) ? picked.size : 0;
}

export function playerQuestions(
  dailyExam: { questionIds: string[]; configSnapshot: unknown },
  questions: Awaited<ReturnType<typeof frozenQuestions>>,
) {
  const byId = new Map(questions.map((question) => [question.id, question]));
  const sections = new Map(readPaperQuestions(dailyExam.configSnapshot).map(row => [row.questionId, row.section]));
  return dailyExam.questionIds.flatMap((id, index) => {
    const question = byId.get(id);
    if (!question) return [];
    return [{
      position: index + 1,
      section: sections.get(id) || question.subject.name,
      id: question.id,
      text: question.text,
      figureAlt: question.figureAlt ?? null,
      type: question.type,
      difficulty: question.difficulty,
      subject: question.subject.name,
      topic: question.topic?.title ?? null,
      options: question.type === "NUMERICAL" ? [] : question.options.map(({id, code, text}) => ({id, code, text})),
    }];
  });
}

function numericEqual(selected: string, expected: string | null) {
  if (!expected) return false;
  const left = parseNumericAnswer(selected);
  const right = parseNumericAnswer(expected);
  if (left !== null && right !== null) return Math.abs(left - right) < 1e-6;
  return selected.trim().toLowerCase() === expected.trim().toLowerCase();
}

async function ensureGoals(userId: string, exam: CandidateExam, questionCount: number, revisionDue: number) {
  const today = todayDate();
  const papers = await prisma.dailyExam.findMany({
    where: { userId, examId: exam.examId, scheduledDate: today }, select: { questionIds: true },
  });
  const assigned = papers.reduce((sum, paper) => sum + paper.questionIds.length, 0);
  const fixedGoals = [
    { type: "QUESTIONS" as const, title: "Answer today's questions", target: Math.max(1, questionCount, assigned), order: 1 },
    { type: "REVISION" as const, title: "Clear due revision", target: Math.max(1, revisionDue), order: 2 },
  ];
  for (const goal of fixedGoals) {
    await prisma.dailyGoal.upsert({
      where: { userId_examId_goalDate_title: { userId, examId: exam.examId, goalDate: today, title: goal.title } },
      update: { target: goal.target },
      create: { userId, examId: exam.examId, goalDate: today, ...goal },
    });
  }

  // The study target is derived from the scheduled papers, so its title changes
  // when the workload changes. Update the existing MINUTES goal instead of
  // creating a second "Study for …" goal for the same day.
  const minuteGoal = await prisma.dailyGoal.findFirst({
    where: { userId, examId: exam.examId, goalDate: today, type: "MINUTES" },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  const title = `Study for ${exam.dailyMinutes} minutes`;
  if (minuteGoal) {
    await prisma.dailyGoal.update({ where: { id: minuteGoal.id }, data: { title, target: exam.dailyMinutes, order: 3 } });
    await prisma.dailyGoal.deleteMany({
      where: { userId, examId: exam.examId, goalDate: today, type: "MINUTES", id: { not: minuteGoal.id } },
    });
  } else {
    await prisma.dailyGoal.create({
      data: { userId, examId: exam.examId, goalDate: today, type: "MINUTES", title, target: exam.dailyMinutes, order: 3 },
    });
  }
}

export async function recordPaperReady(paper: { id: string; status: string; userId: string; title: string; questionIds: string[]; durationMinutes: number }) {
  if (paper.status !== "SCHEDULED" || !paper.questionIds.length) return;
  await prisma.notification.upsert({
    where: { id: "paper-ready-" + paper.id }, update: {},
    create: { id: "paper-ready-" + paper.id, userId: paper.userId, type: "DAILY_EXAM", title: "Your paper is ready", body: `${paper.title} · All ${paper.questionIds.length} questions are ready. You can start anytime today.`, href: `/app/daily/${paper.id}` },
  });
}

export async function ensureDailyExam(userId: string, exam: CandidateExam, slot = 0) {
  const today = todayDate();
  const part = partForSlot(exam, today, slot);
  const sitting = await checkPaperSlot(userId, exam, slot, today);
  const existing = await prisma.dailyExam.findFirst({
    where: { userId, examId: exam.examId, scheduledDate: today, slot },
    include: { attempt: true },
  });
  const revisionDue = await prisma.revisionQueue.count({ where: { userId, examId:exam.examId, status: "PENDING", dueDate: { lte: today } } });

  if (existing) {
    const attemptStatus = existing.attempt?.status;
    // Preserve the sitting and its notification link once it contains questions.
    const stale = !attemptStatus && featureObject(existing.configSnapshot).preparationPaid !== true && !matchesOfficialPaper(existing, part, exam.code);
    if (!stale) {
      await ensureGoals(userId, exam, existing.questionIds.length || exam.dailyTestQuestions, revisionDue);
      return existing;
    }
    await prisma.$transaction(async tx => {
      await lockAccount(tx, userId);
      await tx.dailyExam.deleteMany({where:{id:existing.id,userId,attempt:null}});
      await tx.notification.deleteMany({where:{id:"paper-ready-"+existing.id,userId}});
    });
  }

  if (!part) throw new StudyMessage("Choose a daily schedule for this exam in Training Arena.");
  const runKey = sittingKey(exam.targetId, localDateKey(today), slot, sitting.startsAt, exam.level, part);
  const jobs = await prisma.paperPreparation.findMany({ where: { sittingKey: runKey }, select: { state: true, written: true, quantity: true } });
  if (!jobs.length) throw new StudyMessage("Select Prepare exam in Training Arena to get started.");
  if (jobs.some(job => job.state !== "ready" || job.written !== job.quantity)) throw new StudyMessage("Please allow about 10 minutes for EVA to prepare your paper. We’ll let you know when it’s ready.");
  const pool = await prisma.questionExam.findMany({
    where: {
      examId: exam.examId,
      status: "PUBLISHED",
      active: true,
      question: { tags: { has: "scheduled:" + runKey }, status: "PUBLISHED", active: true, reviewStatus: "REVIEWED", sourceType: {not:"SEED"} },
    },
    orderBy: { questionId: "asc" },
    select: {
      questionId: true,
      category: true,
      marks: true,
      negativeMarks: true,
      question: { select: { text: true, tags:true, type:true, subject: { select: { code: true } } } },
    },
  });

  if (!pool.length) {
    throw new StudyMessage("A reviewed paper is not available yet. Check your schedule in Training Arena.");
  }

  const plan = await buildDailyPaper({
    userId,
    exam,
    part,
    pool: pool.map((item) => ({
      questionId: item.questionId,
      subjectCode: item.question.subject.code,
      category: item.category,
      type:item.question.type,
      fresh:item.question.tags.includes("day:"+today.toISOString().slice(0,10)) && item.question.tags.includes("sitting:"+(part?.code ?? "")+"/"+slot),
      marks: toNumber(item.marks),
      negativeMarks: toNumber(item.negativeMarks),
      text: item.question.text,
    })),
    today, slot,
  });

  if (!plan.picks.length) {
    throw new StudyMessage("We couldn’t prepare your paper. Please try again.");
  }

  const missed = await prisma.dailyExam.updateMany({
    where: {
      userId,
      examId: exam.examId,
      scheduledDate: { lt: today },
      status: { in: ["SCHEDULED", "IN_PROGRESS"] },
      NOT: { configSnapshot: { path: ["mode"], equals: "CUSTOM_TEST" } },
    },
    data: { status: "MISSED", missedAt: new Date() },
  });
  if (missed.count > 0) {
    await notify(userId, "MISSED_EXAM", "A previous daily exam was missed", `${missed.count} earlier daily exam${missed.count === 1 ? "" : "s"} expired without a submission. Start today's paper to keep the rhythm.`, "/app/training");
  }

  const freshDay = "day:" + today.toISOString().slice(0, 10);
  const freshSlot = "sitting:" + (part?.code ?? "") + "/" + slot;
  const freshIds = new Set(pool.filter(row => row.question.tags.includes(freshDay) && row.question.tags.includes(freshSlot)).map(row => row.questionId));
  const paperLabel = plan.mode === "FULL_MOCK" ? "full paper" : "practice set";
  const generated = plan.picks.filter(pick => freshIds.has(pick.questionId)).length;

  try {
    const created = await prisma.$transaction(async tx => {
      await lockAccount(tx,userId);
      const receipt=await tx.activityCharge.findUnique({where:{userId_operation:{userId,operation:"prepare/"+runKey}},select:{paperDebit:true}});
      const debit=featureObject(receipt?.paperDebit);
      const bankIds=typeof debit.confirmedCost==="number" ? plan.picks.map(q=>q.questionId)
        : Array.isArray(debit.bankIds) ? debit.bankIds.filter((id):id is string=>typeof id==="string") : [];
      if(bankIds.length && (await approvedInventory(tx,bankIds)).size!==bankIds.length)
        throw new StudyMessage("A question needs a fresh review. This paper cannot be opened.");
      const target=await tx.candidateExamTarget.findFirst({where:{id:exam.targetId,active:true},select:{preparationLevel:true,dailyStartMinutes:true,paperGapMinutes:true,examParts:true,dailyPaperCount:true}});
      if(!target || target.preparationLevel!==exam.level || target.dailyStartMinutes!==exam.dailyStartMinutes || target.paperGapMinutes!==(exam.paperGapMinutes ?? 45) || (target.dailyPaperCount!==null && slot>=target.dailyPaperCount) || (target.examParts.length && !target.examParts.includes(part.code))) throw new StudyMessage("The paper schedule changed.");
      const delivered=await tx.dailyExam.create({
      data: {
        userId,
        examId: exam.examId,
        scheduledDate: today,
        slot,
        title: `${exam.shortName ?? exam.name} ${paperLabel} ${slot + 1} · ${formatDate(today, { day: "numeric", month: "short" })}`,
        status: "SCHEDULED",
        questionIds: plan.picks.map((item) => item.questionId),
        configSnapshot: {
          formatVersion: 2,
          preparationKey: runKey,
          preparationPaid: await settlePreparation(tx,userId,runKey,dailyPaperCost(generated),"delivered"),
          ...plan.meta,
          ...(part.description ? {practiceNote:part.description} : {}),
          ...(exam.code==="NATA" ? {adaptive:true} : {}),
          ...(part.blocks ? {blocks:part.blocks} : {}),
          level: exam.level,
          durationMinutes: plan.durationMinutes,
          positiveMarks: exam.positiveMarks,
          negativeMarks: exam.negativeMarks,
          examCode: exam.code,
          partCode: part?.code ?? null,
          partName: part?.name ?? null,
          paper: plan.picks,
        },
        durationMinutes: plan.durationMinutes,
        totalMarks: plan.marksTotal,
        negativeMarks: plan.penaltyTotal,
        aiGeneratedCount: generated,
      },
      include: { attempt: true },
    });
      if(bankIds.length) await frozenQuestions(delivered,tx);
      return delivered;
    }, {timeout:20000});
    await ensureGoals(userId, exam, plan.picks.length, revisionDue);
    await recordPaperReady(created);
    return created;
  } catch (error) {
    if (error instanceof TrainingAllowanceError || error instanceof StudyMessage) throw error;
    // Concurrent request created today's paper first.
    const fallback = await prisma.dailyExam.findFirst({
      where: { userId, examId: exam.examId, scheduledDate: today, slot },
      include: { attempt: true },
    });
    if (!fallback) throw new StudyMessage("Could not prepare today's exam. Please retry.");
    await ensureGoals(userId, exam, fallback.questionIds.length || plan.picks.length, revisionDue);
    return fallback;
  }
}

export async function startDailyExam(userId: string, dailyExamId: string, confirmedCost?:number) {
  const dailyExam = await prisma.dailyExam.findFirst({
    where: { id: dailyExamId, userId },
    include: { attempt: true },
  });
  if (!dailyExam) throw new StudyMessage("Daily exam not found.");
  if (dailyExam.attempt?.status === "SUBMITTED") return dailyExam.attempt.id;
  if (dailyExam.attempt) return dailyExam.attempt.id;
  if (dailyExam.status === "MISSED" || dailyExam.status === "EXPIRED" || dailyExam.status === "SUBMITTED") {
    throw new StudyMessage("This daily exam is closed.");
  }
  if (dailyExam.scheduledDate.getTime() < todayDate().getTime() && !readPaperMeta(dailyExam.configSnapshot)?.trainingLabel) {
    await prisma.dailyExam.update({ where: { id: dailyExam.id }, data: { status: "MISSED", missedAt: new Date() } });
    throw new StudyMessage("This daily exam belongs to a previous day and is now closed.");
  }

  const exam = (await getCandidateExams(userId)).find((entry) => entry.examId === dailyExam.examId);
  if (!exam) throw new StudyMessage("This exam is outside your active plan.");
  const prepaid = featureObject(dailyExam.configSnapshot).preparationPaid === true;
  if (!prepaid && !isCustomPaper(dailyExam.configSnapshot) && !matchesOfficialPaper(dailyExam, partForSlot(exam,dailyExam.scheduledDate,dailyExam.slot),exam.code))
    throw new StudyMessage("This paper has been replaced. Open Training Arena for your complete scheduled paper.");
  if (!prepaid && !isCustomPaper(dailyExam.configSnapshot)) {
    await checkPaperSlot(userId, exam, dailyExam.slot, dailyExam.scheduledDate);
  }
  return prisma.$transaction(async tx => {
    await lockAccount(tx, userId);
    const resumed = await tx.examAttempt.findUnique({ where: { dailyExamId }, select: { id: true } });
    if (resumed) return resumed.id;

    if (!prepaid) {
      const cost=paperPrice(dailyExam.questionIds.length);
      if(evaRevision() && confirmedCost!==cost) throw new StudyMessage("Refresh the paper and confirm its current price.");
      await chargeActivity(tx,userId,"exam/"+dailyExamId,cost);
    }
    await frozenQuestions(dailyExam, tx);
    const attempt = await tx.examAttempt.create({ data: {
      dailyExamId, userId, examId: dailyExam.examId, status: "IN_PROGRESS",
      deadline: new Date(Date.now() + dailyExam.durationMinutes * 60_000),
    } });
    await tx.dailyExam.update({ where: { id: dailyExamId }, data: { status: "IN_PROGRESS", startedAt: attempt.startedAt } });
    return attempt.id;
  });
}

export async function getAttemptPaper(userId: string, dailyExamId: string) {
  const dailyExam = await prisma.dailyExam.findFirst({
    where: { id: dailyExamId, userId },
    include: { attempt: true, exam: { select: { code: true, name: true } } },
  });
  if (!dailyExam) throw new StudyMessage("Daily exam not found.");
  const meta = readPaperMeta(dailyExam.configSnapshot);
  if (!dailyExam.attempt) return { state: "NOT_STARTED" as const, dailyExam, meta };
  if (dailyExam.attempt.status === "SUBMITTED") return { state: "SUBMITTED" as const, attemptId: dailyExam.attempt.id, dailyExam, meta };
  if (dailyExam.attempt.reviewStartedAt || dailyExam.attempt.deadline.getTime() <= Date.now()) {
    await submitDailyExam(userId, dailyExam.attempt.id, dailyExam.attempt.draftAnswers);
    return { state: "SUBMITTED" as const, attemptId: dailyExam.attempt.id, dailyExam, meta };
  }

  const questions = await frozenQuestions(dailyExam);
  const paper = playerQuestions(dailyExam, questions);

  return {
    state: "IN_PROGRESS" as const,
    dailyExam,
    attempt: dailyExam.attempt,
    paper,
    meta,
    remainingSeconds: Math.max(0, Math.floor((dailyExam.attempt.deadline.getTime() - Date.now()) / 1000)),
  };
}

export async function submitDailyExam(userId: string, attemptId: string, rawAnswers: unknown, revision?: number) {
  const inputAnswers = answerSchema.parse(rawAnswers);
  const attempt = await prisma.examAttempt.findFirst({
    where: { id: attemptId, userId },
    include: { dailyExam: true, exam: { select: { name: true, code: true } } },
  });
  if (!attempt) throw new StudyMessage("Attempt not found.");
  if (attempt.status === "SUBMITTED") return { attemptId, alreadySubmitted: true };
  const submissionTime=Date.now();
  const expired = !!attempt.reviewStartedAt || attempt.deadline.getTime() <= Date.now();
  if (!expired && revision !== undefined && revision !== attempt.draftRevision)
    throw new StudyMessage("Your paper was updated in another session. Reload before submitting.");
  const block = activeBlock(attempt.dailyExam, attempt.deadline);
  if (!expired && block && !block.final) throw new StudyMessage("You can submit in the final timed section.");
  const saved = expired || block ? answerSchema.parse(attempt.draftAnswers) : [];
  const answers = expired ? saved : mergeBlock(block,saved,inputAnswers);
  if (!answers) throw new StudyMessage("The section has ended. Reload to continue.");

  const [questions, links] = await Promise.all([
    frozenQuestions(attempt.dailyExam),
    prisma.questionExam.findMany({
      where: { examId: attempt.examId, questionId: { in: attempt.dailyExam.questionIds } },
      select: { questionId: true, marks: true, negativeMarks: true },
    }),
  ]);
  const questionById = new Map(questions.map((question) => [question.id, question]));
  const linkById = new Map(links.map((link) => [link.questionId, link]));
  const answerByQuestion = new Map(answers.map((answer) => [answer.questionId, answer]));
  const snapshotPaper = new Map(readPaperQuestions(attempt.dailyExam.configSnapshot).map((item) => [item.questionId, item]));
  const topicIndex = await loadTopicIndex(attempt.examId, [...new Set(questions.map((question) => question.subject.id))]);

  const responses = questions.filter(q=>(q.type==="DRAWING" || q.type==="WRITTEN") && answerByQuestion.get(q.id)?.selected[0]?.trim());
  const evaluations = new Map<string,{marks:number;feedback:string}>();
  for (const answer of answers) {
    if (questionById.get(answer.questionId)?.type!=="WRITTEN" && answer.selected.some(value=>value.length>120))
      throw new StudyMessage("This response exceeds the allowed length.");
  }
  let reviewStartedAt:Date|null=null;
  if (responses.length) {
    const work = await Promise.all(responses.map(async q=>{
      const selected=answerByQuestion.get(q.id)!.selected;
      const maximum=snapshotPaper.get(q.id)?.marks;
      if (selected.length!==1 || !maximum || !q.explanation) throw new StudyMessage("Please check your written or uploaded answer.");
      const photo=q.type==="DRAWING" ? await prisma.examDrawing.findFirst({
        where:{id:selected[0],attemptId,questionId:q.id},select:{png:true},
      }) : null;
      if (q.type==="DRAWING" && !photo) throw new StudyMessage("Please attach your work before submitting.");
      return {id:q.id,text:q.text,rubric:q.explanation,maximum,
        ...(photo ? {image:Buffer.from(photo.png).toString("base64")} : {writing:selected[0]})};
    }));
    // Freeze the submitted draft before the network calls. A retry after a provider
    // outage must score the same work, and concurrent tabs must not double-submit.
    const started=new Date();
    reviewStartedAt=started;
    const lease=await prisma.examAttempt.updateMany({
      where:{id:attemptId,userId,status:"IN_PROGRESS",draftRevision:attempt.draftRevision,
        OR:[{reviewStartedAt:null},{reviewStartedAt:{lt:new Date(+started-90000)}}]},
      data:{reviewStartedAt:started,draftAnswers:answers},
    });
    if (!lease.count) throw new StudyMessage("Your answers are being reviewed or have changed. Reload shortly.");
    try {
      await Promise.all(work.map(async ({id,...response})=>{
        evaluations.set(id,await evaluateResponse({...response,userId,examId:attempt.examId,scoringKey:String(featureObject(attempt.dailyExam.configSnapshot).preparationKey??"")||undefined, requestKey:"evaluate/"+attemptId+"/"+id+"/"+started.getTime()}));
      }));
    } catch {
      await prisma.examAttempt.updateMany({where:{id:attemptId,reviewStartedAt:started},data:{reviewStartedAt:new Date(0)}});
      throw new StudyMessage("Your answers are saved. EVA could not finish marking them. Retry scoring shortly.");
    }
  }

  let totalMarks = 0;
  let obtainedMarks = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;
  let negativeMarks = 0;
  const subjectBreakdown: Breakdown = {};
  const topicBreakdown: Breakdown = {};
  const answerRows: Prisma.UserAnswerCreateManyInput[] = [];
  const revisionItems: { questionId: string; topicId: string | null }[] = [];

  attempt.dailyExam.questionIds.forEach((questionId, index) => {
    const question = questionById.get(questionId);
    if (!question) return;
    const link = linkById.get(questionId);
    const snapshotQuestion = snapshotPaper.get(questionId);
    const resolvedTopic = question.topic ?? pickTopic(question.text, question.subject.id, topicIndex);
    const marks = snapshotQuestion?.marks && snapshotQuestion.marks > 0
      ? snapshotQuestion.marks
      : toNumber(link?.marks ?? 4);
    const penalty = snapshotQuestion
      ? snapshotQuestion.negativeMarks
      : toNumber(link?.negativeMarks ?? 1);
    if (!snapshotQuestion?.qualifyingOnly) totalMarks += marks;
    const submitted = answerByQuestion.get(questionId);
    const selected = submitted?.selected ?? [];
    const evaluation=evaluations.get(questionId);
    const status = evaluation ? "EVALUATED" : question.type==="WRITTEN" || question.type==="DRAWING" ? "UNANSWERED" : gradeAnswer(question,selected);
    let awarded = evaluation?.marks ?? 0;
    if (status === "CORRECT") {
      awarded = marks;
      correctCount += 1;
    } else if (status === "INCORRECT") {
      const partial = snapshotQuestion?.partialCredit ? subsetCredit(question.options,selected) : 0;
      awarded = partial || -penalty;
      incorrectCount += 1;
      if (!partial) negativeMarks += penalty;
      revisionItems.push({ questionId, topicId: resolvedTopic?.id ?? null });
    } else if (status==="UNANSWERED") {
      unansweredCount += 1;
    }
    if (!snapshotQuestion?.qualifyingOnly) obtainedMarks += awarded;
    const subjectKey = snapshotQuestion?.qualifyingOnly ? snapshotQuestion.section ?? question.subject.name : question.subject.name;
    addToBreakdown(subjectBreakdown, subjectKey, status, awarded);
    addToBreakdown(topicBreakdown, resolvedTopic?.title ?? "Unmapped topic", status, awarded);

    answerRows.push({
      attemptId,
      questionId,
      position: index + 1,
      selected,
      status,
      marksAwarded: awarded,
      evaluation:evaluation?.feedback,
      timeSpentSeconds: submitted?.timeSpentSeconds ?? 0,
      flagged: submitted?.flagged ?? false,
    });
  });

  const answered = correctCount + incorrectCount;
  const accuracy = answered ? Math.round((correctCount / answered) * 10000) / 100 : 0;
  const scorePercent = totalMarks ? Math.round((obtainedMarks / totalMarks) * 10000) / 100 : 0;
  const timeTakenSeconds = Math.max(0, Math.min(
    Math.floor((Math.min(+attempt.deadline, submissionTime) - attempt.startedAt.getTime()) / 1000),
    attempt.dailyExam.durationMinutes * 60,
  ));
  const recordDate = attempt.dailyExam.scheduledDate;

  const target = (await getCandidateExams(userId)).find((entry) => entry.examId === attempt.examId);
  const submittedAt = new Date();
  const weakestSubjects = Object.entries(subjectBreakdown)
    .filter(([, row]) => row.incorrect > 0)
    .map(([name, row]) => ({ name, accuracy: row.correct + row.incorrect ? (row.correct / (row.correct + row.incorrect)) * 100 : 0 }))
    .sort((left, right) => left.accuracy - right.accuracy)
    .slice(0, 3);
  const weakestTopics = Object.entries(topicBreakdown)
    .filter(([, row]) => row.incorrect > 0)
    .map(([title, row]) => ({ title, accuracy: row.correct + row.incorrect ? (row.correct / (row.correct + row.incorrect)) * 100 : 0 }))
    .sort((left, right) => left.accuracy - right.accuracy)
    .slice(0, 3);

  const feedbackInput = {
    examName: attempt.exam.name,
    level: attempt.dailyExam.configSnapshot && typeof attempt.dailyExam.configSnapshot === "object" && "level" in attempt.dailyExam.configSnapshot
      ? String((attempt.dailyExam.configSnapshot as Record<string, unknown>).level)
      : "INTERMEDIATE",
    totalQuestions: attempt.dailyExam.questionIds.length,
    correct: correctCount,
    incorrect: incorrectCount,
    unanswered: unansweredCount,
    accuracy,
    scorePercent,
    timeTakenSeconds,
    durationMinutes: attempt.dailyExam.durationMinutes,
    weakestSubjects,
    weakestTopics,
    userId,
    examId: attempt.examId,
  };
  const recorded = await prisma.$transaction(async (tx) => {
    const claimed = await tx.examAttempt.updateMany({ where: { id: attemptId, status: "IN_PROGRESS", reviewStartedAt, ...(!expired && revision !== undefined ? { draftRevision: revision } : {}) }, data: { status: "SUBMITTED",reviewStartedAt:null } });
    if (!claimed.count) {
      if (revision !== undefined && await tx.examAttempt.count({ where: { id: attemptId, status: "IN_PROGRESS" } }))
        throw new StudyMessage("Your saved answers changed. Reload before submitting.");
      return false;
    }
    await tx.userAnswer.deleteMany({ where: { attemptId } });
    if (answerRows.length) await tx.userAnswer.createMany({ data: answerRows });
    await tx.examAttempt.update({
      where: { id: attemptId },
      data: {
        status: "SUBMITTED",
        submittedAt,
        timeTakenSeconds,
        totalMarks,
        obtainedMarks,
        correctCount,
        incorrectCount,
        unansweredCount,
        negativeMarks,
        accuracy,
        scorePercent,
        subjectBreakdown: subjectBreakdown as Prisma.InputJsonValue,
        topicBreakdown: topicBreakdown as Prisma.InputJsonValue,
        aiFeedback: { ...fallbackFeedback(feedbackInput), source: aiConfiguration().enabled ? "PENDING" : "DETERMINISTIC" } as unknown as Prisma.InputJsonValue,
      },
    });
    await tx.dailyExam.update({
      where: { id: attempt.dailyExamId },
      data: { status: "SUBMITTED", submittedAt },
    });
    if (target?.monthlyUntil && !isCustomPaper(attempt.dailyExam.configSnapshot)) {
      const afterBreak = new Date(submittedAt.getTime() + (target.paperGapMinutes ?? EXAM_BREAK_MINUTES) * 60_000);
      const nextToday = attempt.dailyExam.slot + 1 < target.papersPerDay &&
        localDateKey(afterBreak) === recordDate.toISOString().slice(0, 10);
      // When a late paper runs past midnight, the new study day has already begun.
      const nextDay = addDays(recordDate, 1);
      const nextAt = nextToday
        ? afterBreak
        : new Date(nextDay.getTime() + (target.dailyStartMinutes - 330) * 60_000);
      await tx.notification.create({ data: {
        userId, type: "DAILY_EXAM", title: nextToday ? "Your next exam" : "Your next study day",
        body: `${target.shortName ?? target.name} · Paper ${nextToday ? attempt.dailyExam.slot + 2 : 1} at ${formatDateTime(nextAt)} IST. Review your answers and prepare well.`,
        href: `/app/daily?exam=${encodeURIComponent(target.code)}`,
      } });
    }

    for (const item of revisionItems) {
      const existing = await tx.revisionQueue.findFirst({
        where: { userId, questionId: item.questionId, status: "PENDING" },
        select: { id: true },
      });
      if (!existing) {
        await tx.revisionQueue.create({
          data: {
            userId,
            examId: attempt.examId,
            questionId: item.questionId,
            topicId: item.topicId,
            reason: "Incorrect in a daily exam",
            dueDate: addDays(recordDate, correctCount >= incorrectCount ? 2 : 1),
          },
        });
      }
    }

    await tx.performanceRecord.upsert({
      where: { userId_examId_recordDate: { userId, examId: attempt.examId, recordDate } },
      create: {
        userId,
        examId: attempt.examId,
        recordDate,
        testsAttended: 1,
        totalQuestions: attemptsTotal(attempt.dailyExam.questionIds.length),
        correct: correctCount,
        incorrect: incorrectCount,
        unanswered: unansweredCount,
        marksObtained: obtainedMarks,
        marksTotal: totalMarks,
        accuracy,
        studyMinutes: Math.round(timeTakenSeconds / 60),
      },
      update: {
        testsAttended: { increment: 1 },
        totalQuestions: { increment: attempt.dailyExam.questionIds.length },
        correct: { increment: correctCount },
        incorrect: { increment: incorrectCount },
        unanswered: { increment: unansweredCount },
        marksObtained: { increment: obtainedMarks },
        marksTotal: { increment: totalMarks },
        studyMinutes: { increment: Math.round(timeTakenSeconds / 60) },
      },
    });
    const record = await tx.performanceRecord.findUnique({
      where: { userId_examId_recordDate: { userId, examId: attempt.examId, recordDate } },
    });
    if (record) {
      const recordAnswered = record.correct + record.incorrect;
      await tx.performanceRecord.update({
        where: { id: record.id },
        data: { accuracy: recordAnswered ? Math.round((record.correct / recordAnswered) * 10000) / 100 : 0 },
      });
    }

    const goals = await tx.dailyGoal.findMany({ where: { userId, examId: attempt.examId, goalDate: recordDate } });
    for (const goal of goals) {
      const increment = goal.type === "QUESTIONS"
        ? answered + unansweredCount
        : goal.type === "REVISION"
          ? revisionItems.length
          : goal.type === "MINUTES"
            ? Math.round(timeTakenSeconds / 60)
            : 0;
      if (!increment) continue;
      const progress = Math.min(goal.target, goal.progress + increment);
      await tx.dailyGoal.update({
        where: { id: goal.id },
        data: { progress, completedAt: goal.completedAt ?? (progress >= goal.target ? new Date() : null) },
      });
    }
    return true;
  }, { timeout: 60_000 });
  if (!recorded) return { attemptId, alreadySubmitted: true };

  if (aiConfiguration().enabled) after(() => finishExamFeedback(attemptId, feedbackInput, userId));

  if (scorePercent === 100) {
    await notify(userId, "PERFORMANCE", "Full marks", `You scored ${obtainedMarks}/${totalMarks} on today's ${attempt.exam.name} paper.`, `/app/daily/${attempt.dailyExamId}/result`);
  } else if (accuracy >= 80) {
    await notify(userId, "PERFORMANCE", "Strong accuracy", `You answered ${correctCount} of ${attempt.dailyExam.questionIds.length} correctly (${accuracy.toFixed(0)}%).`, `/app/daily/${attempt.dailyExamId}/result`);
  }

  return { attemptId, alreadySubmitted: false, accuracy, scorePercent, correctCount, incorrectCount, unansweredCount };
}

function attemptsTotal(count: number) {
  return count;
}

export async function getAttemptResult(userId: string, attemptId: string) {
  const attempt = await prisma.examAttempt.findFirst({
    where: { id: attemptId, userId },
    include: {
      exam: { select: { name: true, code: true, officialUrl: true } },
      dailyExam: { select: { id: true, title: true, scheduledDate: true, durationMinutes: true, configSnapshot: true, questionIds: true } },
      answers: { orderBy: { position: "asc" } },
    },
  });
  if (!attempt) throw new StudyMessage("Result not found.");
  if (attempt.status !== "SUBMITTED") throw new StudyMessage("This attempt has not been submitted yet.");

  const questions = await frozenQuestions(attempt.dailyExam);
  const byId = new Map(questions.map((question) => [question.id, question]));
  const snapshotPaper = new Map(readPaperQuestions(attempt.dailyExam.configSnapshot).map((item) => [item.questionId, item]));
  const topicIndex = await loadTopicIndex(attempt.examId, [...new Set(questions.map((question) => question.subject.id))]);
  const review = attempt.answers.flatMap((answer) => {
    const question = byId.get(answer.questionId);
    if (!question) return [];
    const topic = question.topic ?? pickTopic(question.text, question.subject.id, topicIndex);
    return [{
      id: question.id,
      position: answer.position,
      text: question.text,
      figureAlt: question.figureAlt ?? null,
      type: question.type,
      subject: question.subject.name,
      topic: topic
        ? {
            id: topic.id,
            title: topic.title,
            chapter: topic.chapter.title,
            unit: topic.chapter.unit.title,
            inferred: !question.topic,
          }
        : null,
      section: snapshotPaper.get(question.id)?.section ?? null,
      explanation: question.explanation,
      numericalAnswer: question.numericalAnswer,
      status: answer.status,
      evaluation:answer.evaluation,
      marksAwarded: toNumber(answer.marksAwarded),
      selected: Array.isArray(answer.selected) ? answer.selected.map(String) : [],
      options: question.options.map((option) => ({ id: option.id, code: option.code, text: option.text, isCorrect: option.isCorrect })),
      timeSpentSeconds: answer.timeSpentSeconds,
      flagged: answer.flagged,
    }];
  });

  const feedback = attempt.aiFeedback as unknown as (ExamFeedback & { source?: "AI" | "DETERMINISTIC" }) | null;
  const subjectBreakdown = attempt.subjectBreakdown as unknown as Breakdown;
  const displayTopicBreakdown: Breakdown = {};
  for (const item of review) {
    addToBreakdown(displayTopicBreakdown, item.topic?.title ?? `${item.subject} revision`, item.status, item.marksAwarded);
  }
  const weakSubjects = Object.entries(subjectBreakdown)
    .filter(([, row]) => row.incorrect > 0)
    .map(([name, row]) => ({ name, accuracy: row.correct + row.incorrect ? (row.correct / (row.correct + row.incorrect)) * 100 : 0 }))
    .sort((left, right) => left.accuracy - right.accuracy)
    .slice(0, 3);
  const weakTopics = Object.entries(displayTopicBreakdown)
    .filter(([, row]) => row.incorrect > 0)
    .map(([title, row]) => ({ title, accuracy: (row.correct / (row.correct + row.incorrect)) * 100 }))
    .sort((left, right) => left.accuracy - right.accuracy)
    .slice(0, 3);
  const feedbackPending = isExamFeedbackPending(attempt.aiFeedback, attempt.submittedAt);
  const shownFeedback = feedback?.source === "AI"
    ? feedback
    : {
        ...fallbackFeedback({
          examName: attempt.exam.name,
          level: attempt.dailyExam.configSnapshot && typeof attempt.dailyExam.configSnapshot === "object" && "level" in attempt.dailyExam.configSnapshot
            ? String((attempt.dailyExam.configSnapshot as Record<string, unknown>).level)
            : "INTERMEDIATE",
          totalQuestions: attempt.dailyExam.questionIds.length,
          correct: attempt.correctCount,
          incorrect: attempt.incorrectCount,
          unanswered: attempt.unansweredCount,
          accuracy: toNumber(attempt.accuracy),
          scorePercent: toNumber(attempt.scorePercent),
          timeTakenSeconds: attempt.timeTakenSeconds,
          durationMinutes: attempt.dailyExam.durationMinutes,
          weakestSubjects: weakSubjects,
          weakestTopics: weakTopics,
          userId,
          examId: attempt.examId,
        }),
        ...(feedbackPending ? { summary: "Your score and revision advice are ready. AI feedback is being prepared." } : {}),
        source: "DETERMINISTIC" as const,
      };

  return {
    attempt: {
      id: attempt.id,
      examName: attempt.exam.name,
      practiceNote:featureObject(attempt.dailyExam.configSnapshot).practiceNote,
      examCode: attempt.exam.code,
      examId: attempt.examId,
      officialUrl: (await officialSyllabus(attempt.exam.code, attempt.examId))?.url ?? null,
      title: attempt.dailyExam.title,
      scheduledDate: attempt.dailyExam.scheduledDate,
      submittedAt: attempt.submittedAt,
      timeTakenSeconds: attempt.timeTakenSeconds,
      durationMinutes: attempt.dailyExam.durationMinutes,
      totalMarks: toNumber(attempt.totalMarks),
      obtainedMarks: toNumber(attempt.obtainedMarks),
      accuracy: toNumber(attempt.accuracy),
      scorePercent: toNumber(attempt.scorePercent),
      correctCount: attempt.correctCount,
      incorrectCount: attempt.incorrectCount,
      unansweredCount: attempt.unansweredCount,
      negativeMarks: toNumber(attempt.negativeMarks),
      aiFeedback: shownFeedback,
      feedbackSource: feedback?.source === "AI" ? "AI" : "DETERMINISTIC",
      feedbackPending,
    },
    review,
    paperMeta: readPaperMeta(attempt.dailyExam.configSnapshot),
    subjectBreakdown: Object.entries(subjectBreakdown).map(([name, row]) => ({ name, ...row })),
    topicBreakdown: Object.entries(displayTopicBreakdown)
      .map(([title, row]) => ({ title, ...row }))
      .sort((left, right) => right.total - left.total)
      .slice(0, 8),
    scoreLine: `${toNumber(attempt.obtainedMarks)} / ${toNumber(attempt.totalMarks)}`,
    accuracyLine: `${toNumber(attempt.accuracy).toFixed(1)}%`,
    scorePercent: percent(toNumber(attempt.obtainedMarks), toNumber(attempt.totalMarks)),
  };
}

export async function getDailyHistory(userId: string, examId: string) {
  return prisma.dailyExam.findMany({
    where: { userId, examId, slot: { gte: 0, lt: 1000 } },
    orderBy: [{ scheduledDate: "desc" }, { slot: "asc" }],
    take: 30,
    include: { attempt: { select: { id: true, status: true, accuracy: true, obtainedMarks: true, totalMarks: true, submittedAt: true, correctCount: true, incorrectCount: true, unansweredCount: true } } },
  });
}
