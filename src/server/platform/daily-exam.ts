import { dailyPaperCost } from "@/shared/activity-prices";
import { chargeActivity } from "./training-wallet";
import { frozenQuestions } from "./frozen-paper";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { fallbackFeedback, type ExamFeedback } from "@/server/ai/tasks";
import { after } from "next/server";
import { aiConfiguration } from "@/server/env";
import { finishExamFeedback, isExamFeedbackPending } from "./exam-feedback";
import { evaluateAchievements } from "./achievements";
import { EXAM_BREAK_MINUTES } from "@/shared/daily-workload";
import { partForSlot } from "./candidate";
import { hasPro } from "./pro";
import { lockAccount } from "./training-wallet";
import { mockMonthlyActive } from "@/shared/daily-workload";
import { SubscriptionRequired } from "./study-access";
import { officialSyllabus } from "./official-syllabus";
import { sittingKey } from "./scheduled-sitting";
import { getPaperSchedule, checkPaperSlot } from "./paper-schedule";
import { getCandidateExams, type CandidateExam } from "./candidate";
import { notify } from "./notifications";
import { findExamPart, readExamPattern, type PatternPart, type PatternSection } from "./patterns";
import { addDays, formatDate, formatDateTime, localDateKey, percent, todayDate, toNumber } from "./utils";

const answerSchema = z.array(z.object({
  questionId: z.string().min(1).max(100),
  selected: z.array(z.string().max(120)).max(8).default([]),
  timeSpentSeconds: z.number().int().min(0).max(24 * 3600).default(0),
  flagged: z.boolean().default(false),
})).max(300);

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

type PaperPlanQuestion = { questionId: string; section: string | null; marks: number; negativeMarks: number };

type PoolItem = {
  questionId: string;
  subjectCode: string | null;
  type?: string;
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

function readPaperQuestions(snapshot: unknown): PaperPlanQuestion[] {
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
    }];
  });
}

/**
 * Drawing/design sections are evaluated by human examiners and cannot be
 * scored from a stored answer key. They stay in the official pattern for
 * display, but an objective mock excludes them instead of quietly filling a
 * sketching slot with an MCQ.
 */
function isSubjectiveSection(section: PatternSection) {
  if (/subjective|drawing|sketch/i.test(section.note ?? "")) return true;
  return section.marksPerQuestion === 0 && section.questionCount <= 1 && !section.mcqCount && !section.numericalCount;
}

function objectiveSections(part: PatternPart | null) {
  return (part?.sections ?? []).filter((section) => !isSubjectiveSection(section));
}

function objectiveTotal(part: PatternPart | null, fallback: number) {
  if (!part) return fallback;
  const total = objectiveSections(part).reduce((sum, section) => sum + section.questionCount, 0);
  return total > 0 ? total : Math.max(1, part.totalQuestions);
}

function objectiveMarks(part: PatternPart | null, fallback: number) {
  if (!part) return fallback;
  const total = objectiveSections(part).reduce(
    (sum, section) => sum + (section.totalMarks ?? section.questionCount * section.marksPerQuestion),
    0,
  );
  return total > 0 ? total : fallback;
}

/**
 * Practice papers stay substantial even when the reviewed bank cannot cover the
 * official count: half of the real paper (and never fewer than the configured
 * daily size), capped by what the bank actually holds.
 */
function practiceSize(officialTotal: number, dailyTestQuestions: number) {
  return Math.max(1, Math.min(officialTotal, Math.max(dailyTestQuestions, Math.ceil(officialTotal * 0.5))));
}

/**
 * Two rows can hold the same question text under different IDs (imports and
 * authoring runs both create rows). The paper must never show one stem twice,
 * so the selector de-duplicates on normalized content as well as on ID.
 */
function contentFingerprint(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ").replace(/[^\p{L}\p{N} ]+/gu, "");
}

/**
 * Picks questions section by section. Section quotas are honoured while the
 * reviewed bank has matching subject questions; any shortfall is filled from
 * the remaining pool so the paper still reaches its target length. The returned
 * coverage is stored with the paper so the UI can state exactly how faithful
 * the paper is to the official blueprint. Subjective sections are reported but
 * never filled with objective questions.
 */
function selectPaperQuestions(pool: PoolItem[], part: PatternPart | null, target: number) {
  const used = new Set<string>();
  const usedContent = new Set<string>();
  const picks: PaperPlanQuestion[] = [];
  const coverage: PaperMeta["sectionCoverage"] = [];
  const sections = objectiveSections(part);
  const officialTotal = part ? objectiveTotal(part, target) : target;
  const scale = Math.min(1, target / officialTotal);

  const isNew = (item: PoolItem) => {
    if (used.has(item.questionId)) return false;
    const fingerprint = contentFingerprint(item.text);
    return fingerprint.length > 0 && !usedContent.has(fingerprint);
  };
  const take = (item: PoolItem, sectionName: string | null, section?: PatternSection) => {
    const marks = section
      ? section.marksPerQuestion > 0
        ? section.marksPerQuestion
        : section.totalMarks && section.questionCount > 0
          ? section.totalMarks / section.questionCount
          : item.marks
      : item.marks;
    const negativeMarks = section ? section.negativeMarks : item.negativeMarks;
    used.add(item.questionId);
    usedContent.add(contentFingerprint(item.text));
    picks.push({
      questionId: item.questionId,
      section: sectionName,
      marks,
      negativeMarks,
    });
  };

  if (sections.length) {
    for (const section of sections) {
      if (picks.length >= target) break;
      const sectionTarget = scale >= 1 ? section.questionCount : Math.max(1, Math.round(section.questionCount * scale));
      const desired = Math.max(0, Math.min(sectionTarget, section.questionCount, target - picks.length));
      let taken = 0;
      const numeric = Math.min(desired, Math.round((section.numericalCount ?? 0)*scale));
      for (const [kind, quota] of [["NUMERICAL",numeric],["CHOICE",desired-numeric]] as const) {
        let count=0;
        for (const item of pool) {
          if (count>=quota) break;
          if (!isNew(item) || (section.subjectCode && item.subjectCode!==section.subjectCode)) continue;
          if ((item.type==="NUMERICAL") !== (kind==="NUMERICAL")) continue;
          take(item,section.name,section); count++; taken++;
        }
      }
      coverage.push({ name: section.name, required: section.questionCount, selected: taken });
    }
  }

  for (const item of pool) {
    if (picks.length >= target) break;
    if (!isNew(item)) continue;
    take(item, null);
  }

  if (part) {
    for (const section of part.sections) {
      if (!isSubjectiveSection(section)) continue;
      coverage.push({ name: `${section.name} (subjective — not auto-scored)`, required: 0, selected: 0 });
    }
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
  const officialTotal = part ? objectiveTotal(part, exam.totalQuestions) : Math.max(1, exam.totalQuestions);
  const officialDuration = Math.max(10, part?.durationMinutes ?? exam.durationMinutes);
  const officialMarksTotal = part ? objectiveMarks(part, part.totalMarks) : exam.totalQuestions * exam.positiveMarks;
  const isFullMock = pool.length >= officialTotal;
  const practiceTarget = practiceSize(officialTotal, exam.dailyTestQuestions);
  const target = isFullMock ? officialTotal : Math.min(pool.length, practiceTarget);

  const recentPapers = await prisma.dailyExam.findMany({
    where: { userId, examId: exam.examId, scheduledDate: { gte: addDays(today, -10) } },
    select: { questionIds: true },
  });
  const recent = new Set(recentPapers.flatMap((paper) => paper.questionIds));
  const seed = hashValue(`${today.toISOString().slice(0, 10)}:${userId}:${exam.code}:${part?.code ?? "default"}:${input.slot}`);
  const ordered = [...pool].sort((left, right) => {
    const leftSeen = recent.has(left.questionId) ? 1 : 0;
    const rightSeen = recent.has(right.questionId) ? 1 : 0;
    if (leftSeen !== rightSeen) return leftSeen - rightSeen;
    if (!!left.fresh !== !!right.fresh) return left.fresh ? -1 : 1;
    return hashValue(`${seed}:${left.questionId}`) - hashValue(`${seed}:${right.questionId}`) || left.questionId.localeCompare(right.questionId);
  });

  const initial = selectPaperQuestions(ordered, part, target);
  const coverageComplete = initial.picks.length === officialTotal && initial.coverage.every((section) => section.selected >= section.required);
  let picks = initial.picks;
  let coverage = initial.coverage;
  if (isFullMock && !coverageComplete) {
    // The bank can be large enough overall but empty in one official section.
    // Falling back to a practice set keeps the label honest and records which
    // section is short instead of calling a skewed paper a full mock.
    const practiceTarget = Math.min(pool.length, practiceSize(officialTotal, exam.dailyTestQuestions));
    const retry = selectPaperQuestions(ordered, part, practiceTarget);
    picks = retry.picks;
    coverage = retry.coverage;
  }
  const mode: PaperMode = part?.code!=="DAILY_PRACTICE" && isFullMock && coverageComplete ? "FULL_MOCK" : "PRACTICE_SET";
  const durationMinutes = mode === "FULL_MOCK"
    ? officialDuration
    : Math.max(10, Math.min(90, Math.round((officialDuration * picks.length) / officialTotal)));
  const marksTotal = picks.reduce((sum, item) => sum + item.marks, 0);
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

function addToBreakdown(bucket: Breakdown, key: string, status: "CORRECT" | "INCORRECT" | "UNANSWERED", marks: number) {
  const row = bucket[key] ?? { total: 0, correct: 0, incorrect: 0, unanswered: 0, marks: 0 };
  row.total += 1;
  row.marks += marks;
  if (status === "CORRECT") row.correct += 1;
  else if (status === "INCORRECT") row.incorrect += 1;
  else row.unanswered += 1;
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
  const paid = await hasPro(userId);
  if (paid) {
    await checkPaperSlot(userId, exam, slot, today);
  } else {
    const existingAttempt = await prisma.examAttempt.findFirst({ where: { userId }, include: { dailyExam: { include: { attempt: true } } } });
    if (slot !== 0) throw new SubscriptionRequired();
    if (existingAttempt) {
      if (existingAttempt.examId === exam.examId && existingAttempt.status === "IN_PROGRESS") return existingAttempt.dailyExam;
      throw new SubscriptionRequired();
    }
    if (await prisma.mockAttempt.findFirst({ where: { userId }, select: { id: true } })) throw new SubscriptionRequired();
  }
  const existing = await prisma.dailyExam.findFirst({
    where: { userId, examId: exam.examId, scheduledDate: today, slot },
    include: { attempt: true },
  });
  const revisionDue = await prisma.revisionQueue.count({ where: { userId, examId:exam.examId, status: "PENDING", dueDate: { lte: today } } });

  if (existing) {
    const attemptStatus = existing.attempt?.status;
    // Preserve the sitting and its notification link once it contains questions.
    const stale = !attemptStatus && !existing.questionIds.length;
    if (!stale) {
      await ensureGoals(userId, exam, existing.questionIds.length || exam.dailyTestQuestions, revisionDue);
      return existing;
    }
    await prisma.dailyExam.delete({ where: { id: existing.id } });
  }

  let runKey:string|undefined;
  if(paid) {
    const schedule=await getPaperSchedule(userId,exam,today), sitting=schedule[slot];
    if(!sitting || !part) throw new Error("Choose a daily schedule for this exam in Training Arena.");
    runKey=sittingKey(exam.targetId,localDateKey(today),slot,sitting.startsAt,exam.level,part.code);
    const jobs=await prisma.paperPreparation.findMany({where:{sittingKey:runKey},select:{state:true,written:true,quantity:true}});
    if(!jobs.length || jobs.some(j=>j.state!=="ready" || j.written!==j.quantity)) throw new Error("Your scheduled paper will open after EVA finishes generating it and Claude verifies every answer.");
  }
  const pool = await prisma.questionExam.findMany({
    where: {
      examId: exam.examId,
      status: "PUBLISHED",
      active: true,
      question: { ...(runKey ? {tags:{has:"scheduled:"+runKey}} : {}), status: "PUBLISHED", active: true, reviewStatus: "REVIEWED", sourceType: {not:"SEED"} },
    },
    orderBy: { questionId: "asc" },
    select: {
      questionId: true,
      marks: true,
      negativeMarks: true,
      question: { select: { text: true, tags:true, type:true, subject: { select: { code: true } } } },
    },
  });

  if (!pool.length) {
    throw new Error("A reviewed paper is not available yet. Check your schedule in Training Arena.");
  }

  const plan = await buildDailyPaper({
    userId,
    exam,
    part,
    pool: pool.map((item) => ({
      questionId: item.questionId,
      subjectCode: item.question.subject.code,
      type:item.question.type,
      fresh:item.question.tags.includes("day:"+today.toISOString().slice(0,10)) && item.question.tags.includes("sitting:"+(part?.code ?? "")+"/"+slot),
      marks: toNumber(item.marks),
      negativeMarks: toNumber(item.negativeMarks),
      text: item.question.text,
    })),
    today, slot,
  });

  if (!plan.picks.length) {
    throw new Error("Today's paper could not be assembled from the reviewed bank. Please retry.");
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
    await notify(userId, "MISSED_EXAM", "A previous daily exam was missed", `${missed.count} earlier daily exam${missed.count === 1 ? "" : "s"} expired without a submission. Start today's paper to keep the rhythm.`, "/app/daily");
  }

  const freshDay = "day:" + today.toISOString().slice(0, 10);
  const freshSlot = "sitting:" + (part?.code ?? "") + "/" + slot;
  const freshIds = new Set(pool.filter(row => row.question.tags.includes(freshDay) && row.question.tags.includes(freshSlot)).map(row => row.questionId));
  const paperLabel = plan.mode === "FULL_MOCK" ? "full mock" : "practice set";

  try {
    const created = await prisma.$transaction(async tx => {
      await lockAccount(tx,userId);
      if(runKey) {
        const target=await tx.candidateExamTarget.findFirst({where:{id:exam.targetId,active:true},select:{preparationLevel:true,dailyStartMinutes:true,paperGapMinutes:true,examParts:true,dailyPaperCount:true}});
        if(!target || target.preparationLevel!==exam.level || target.dailyStartMinutes!==exam.dailyStartMinutes || target.paperGapMinutes!==(exam.paperGapMinutes ?? 45) || (target.dailyPaperCount!==null && slot>=target.dailyPaperCount) || (target.examParts.length && !target.examParts.includes(part!.code))) throw new Error("The paper schedule changed.");
      }
      return tx.dailyExam.create({
      data: {
        userId,
        examId: exam.examId,
        scheduledDate: today,
        slot,
        title: `${exam.shortName ?? exam.name} ${paperLabel} ${slot + 1} · ${formatDate(today, { day: "numeric", month: "short" })}`,
        status: "SCHEDULED",
        questionIds: plan.picks.map((item) => item.questionId),
        configSnapshot: {
          ...plan.meta,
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
        aiGeneratedCount: plan.picks.filter(pick => freshIds.has(pick.questionId)).length,
      },
      include: { attempt: true },
    });
    });
    await ensureGoals(userId, exam, plan.picks.length, revisionDue);
    await recordPaperReady(created);
    return created;
  } catch {
    // Concurrent request created today's paper first.
    const fallback = await prisma.dailyExam.findFirst({
      where: { userId, examId: exam.examId, scheduledDate: today, slot },
      include: { attempt: true },
    });
    if (!fallback) throw new Error("Could not prepare today's exam. Please retry.");
    await ensureGoals(userId, exam, fallback.questionIds.length || plan.picks.length, revisionDue);
    return fallback;
  }
}

export async function startDailyExam(userId: string, dailyExamId: string) {
  const dailyExam = await prisma.dailyExam.findFirst({
    where: { id: dailyExamId, userId },
    include: { attempt: true },
  });
  if (!dailyExam) throw new Error("Daily exam not found.");
  if (dailyExam.attempt?.status === "SUBMITTED") return dailyExam.attempt.id;
  if (dailyExam.attempt) return dailyExam.attempt.id;
  if (dailyExam.status === "MISSED" || dailyExam.status === "EXPIRED" || dailyExam.status === "SUBMITTED") {
    throw new Error("This daily exam is closed.");
  }
  if (dailyExam.scheduledDate.getTime() < todayDate().getTime() && !readPaperMeta(dailyExam.configSnapshot)?.trainingLabel) {
    await prisma.dailyExam.update({ where: { id: dailyExam.id }, data: { status: "MISSED", missedAt: new Date() } });
    throw new Error("This daily exam belongs to a previous day and is now closed.");
  }

  const exam = (await getCandidateExams(userId)).find((entry) => entry.examId === dailyExam.examId);
  if (!exam) throw new Error("This exam is outside your active plan.");
  if (await hasPro(userId) && !isCustomPaper(dailyExam.configSnapshot)) {
    await checkPaperSlot(userId, exam, dailyExam.slot, dailyExam.scheduledDate);
  }
  return prisma.$transaction(async tx => {
    await lockAccount(tx, userId);
    const resumed = await tx.examAttempt.findUnique({ where: { dailyExamId }, select: { id: true } });
    if (resumed) return resumed.id;
    const subscription = await tx.subscription.findUnique({ where: { userId } });
    if (!mockMonthlyActive(subscription)) {
      if (dailyExam.slot !== 0 || isCustomPaper(dailyExam.configSnapshot)
        || await tx.examAttempt.findFirst({ where: { userId }, select: { id: true } })
        || await tx.mockAttempt.findFirst({ where: { userId }, select: { id: true } })) throw new SubscriptionRequired();
    }
    if (mockMonthlyActive(subscription)) await chargeActivity(tx,userId,"exam/"+dailyExamId,dailyPaperCost(dailyExam.aiGeneratedCount));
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
  if (!dailyExam) throw new Error("Daily exam not found.");
  const meta = readPaperMeta(dailyExam.configSnapshot);
  if (!dailyExam.attempt) return { state: "NOT_STARTED" as const, dailyExam, meta };
  if (dailyExam.attempt.status === "SUBMITTED") return { state: "SUBMITTED" as const, attemptId: dailyExam.attempt.id, dailyExam, meta };
  if (dailyExam.attempt.deadline.getTime() <= Date.now()) {
    await submitDailyExam(userId, dailyExam.attempt.id, dailyExam.attempt.draftAnswers);
    return { state: "SUBMITTED" as const, attemptId: dailyExam.attempt.id, dailyExam, meta };
  }

  const questions = await frozenQuestions(dailyExam);
  const byId = new Map(questions.map((question) => [question.id, question]));
  const sections = new Map(readPaperQuestions(dailyExam.configSnapshot).map(row => [row.questionId, row.section]));
  const paper = dailyExam.questionIds.flatMap((id, index) => {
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
  if (!attempt) throw new Error("Attempt not found.");
  if (attempt.status === "SUBMITTED") return { attemptId, alreadySubmitted: true };
  const expired = attempt.deadline.getTime() <= Date.now();
  if (!expired && revision !== undefined && revision !== attempt.draftRevision)
    throw new Error("Your paper was updated in another session. Reload before submitting.");
  const answers = expired
    ? answerSchema.parse(attempt.draftAnswers) : inputAnswers;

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
    totalMarks += marks;
    const submitted = answerByQuestion.get(questionId);
    const selected = submitted?.selected ?? [];
    const correctOptions = question.options.filter((option) => option.isCorrect);
    let status: "CORRECT" | "INCORRECT" | "UNANSWERED" = "UNANSWERED";
    let awarded = 0;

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

    if (status === "CORRECT") {
      awarded = marks;
      correctCount += 1;
    } else if (status === "INCORRECT") {
      awarded = -penalty;
      incorrectCount += 1;
      negativeMarks += penalty;
      revisionItems.push({ questionId, topicId: resolvedTopic?.id ?? null });
    } else {
      unansweredCount += 1;
    }
    obtainedMarks += awarded;
    const subjectKey = question.subject.name;
    addToBreakdown(subjectBreakdown, subjectKey, status, awarded);
    addToBreakdown(topicBreakdown, resolvedTopic?.title ?? "Unmapped topic", status, awarded);

    answerRows.push({
      attemptId,
      questionId,
      position: index + 1,
      selected,
      status,
      marksAwarded: awarded,
      timeSpentSeconds: submitted?.timeSpentSeconds ?? 0,
      flagged: submitted?.flagged ?? false,
    });
  });

  const answered = correctCount + incorrectCount;
  const accuracy = answered ? Math.round((correctCount / answered) * 10000) / 100 : 0;
  const scorePercent = totalMarks ? Math.round((Math.max(0, obtainedMarks) / totalMarks) * 10000) / 100 : 0;
  const timeTakenSeconds = Math.max(0, Math.min(
    Math.floor((Date.now() - attempt.startedAt.getTime()) / 1000),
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
    const claimed = await tx.examAttempt.updateMany({ where: { id: attemptId, status: "IN_PROGRESS", ...(!expired && revision !== undefined ? { draftRevision: revision } : {}) }, data: { status: "SUBMITTED" } });
    if (!claimed.count) {
      if (revision !== undefined && await tx.examAttempt.count({ where: { id: attemptId, status: "IN_PROGRESS" } }))
        throw new Error("Your saved answers changed. Reload before submitting.");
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

  await evaluateAchievements(userId);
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
  if (!attempt) throw new Error("Result not found.");
  if (attempt.status !== "SUBMITTED") throw new Error("This attempt has not been submitted yet.");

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
