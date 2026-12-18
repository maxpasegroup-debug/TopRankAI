import { singlePaperChoice } from "@/shared/paper-choices";
import { approvedInventory } from "@/server/question/authoring";
import type { CandidateExam } from "./candidate";
import { verifiedRollout } from "@/server/ai/eva-policy";
import { prisma } from "@/server/db";
import type { LearningCheck, Prisma } from "@/generated/prisma/client";

export const GENERAL = "general";
export type CheckItem = {
  id: string; subject: string; topic: string; chapter?:string; difficulty?:"EASY"|"MEDIUM"|"HARD"; preview?:string; stem: string; options: string[]; key: number; explanation: string;
};
export type Measure = { name: string; correct: number; total: number };
export type CheckResult = {
  correct: number; total: number; subjects: Measure[]; topics: Measure[]; focus: string; circumstances?: string; challenge?:string; format?:string; sourcePaper?: string; nextTopic?: string; focusField?: "subject" | "topic"; comparison?: {name:string; previousCorrect:number; previousTotal:number; correct:number; total:number};
};
export const circumstances = ["School or college", "Working", "Full-time exam preparation", "My schedule varies"];
export const studyPreferences:Record<"circumstances"|"challenge"|"format",string[]> = {
  circumstances,
  challenge:["Finding uninterrupted time","Remembering topics later","Solving within the time limit","Understanding new concepts"],
  format:["Worked examples","Short practice sets","Reviewing explanations"],
};
export const checkHref = (scope: string) => "/app/assessment?dream=" + encodeURIComponent(scope);
export const itemsOf = (row: Pick<LearningCheck,"items">) => row.items as unknown as CheckItem[];
export const resultOf = (row?: Pick<LearningCheck,"result"> | null) => row?.result as unknown as CheckResult | null;

export const generalItems: CheckItem[] = [
  {id:"g1",subject:"Numerical reasoning",topic:"Ratios",stem:"A study session has 20 minutes of reading for every 10 minutes of practice. How many of its 90 minutes are for practice?",options:["20","30","45","60"],key:1,explanation:"One of every three minutes goes to practice. Divide 90 by 3."},
  {id:"g2",subject:"Reasoning",topic:"Ordering",stem:"Leela finishes before Rani. Arun finishes after Rani. Which statement must be true?",options:["Arun finishes first","Rani finishes last","Leela finishes before Arun","Leela and Arun finish together"],key:2,explanation:"The two clues put the three in the order Leela, Rani, Arun."},
  {id:"g3",subject:"Attention",topic:"Comparison",stem:"Which code matches K7MP42 exactly?",options:["K7PM42","K7MP24","K7NP42","K7MP42"],key:3,explanation:"Compare one character at a time. Only the fourth code preserves all six positions."},
  {id:"g4",subject:"Comprehension",topic:"Reading conditions",stem:"A library renews books online unless another reader has reserved them. Which book can you definitely renew online under this rule?",options:["A book reserved for tomorrow","A book with no reservation","Any book returned late","Every reference book"],key:1,explanation:"The stated exception is another reader’s reservation. The rule says nothing about special types of book."},
];

export function scoreCheck(items: CheckItem[], answers: number[]): CheckResult {
  function breakdown(field: "subject" | "topic") {
    const groups = new Map<string,Measure>();
    items.forEach((item, i) => {
      const group = groups.get(item[field]) ?? {name:item[field], correct:0, total:0};
      group.total++;
      if (answers[i] === item.key) group.correct++;
      groups.set(item[field], group);
    });
    return [...groups.values()].sort((a,b) => a.correct/a.total - b.correct/b.total || b.total-a.total || a.name.localeCompare(b.name));
  }
  const topics = breakdown("topic");
  return {correct: items.filter((q,i) => q.key === answers[i]).length, total:items.length, subjects:breakdown("subject"), topics, focus:topics.find(t=>t.correct<t.total)?.name ?? ""};
}

export function remainingTopic(latestFirst: CheckResult[]): Measure | undefined {
  const latestByTopic = new Map<string,Measure>();
  for (const result of latestFirst) for (const topic of result.topics) {
    if (topic.total > 0 && !latestByTopic.has(topic.name)) latestByTopic.set(topic.name,topic);
  }
  return [...latestByTopic.values()].filter(t=>t.correct<t.total).sort((a,b)=>a.correct/a.total-b.correct/b.total || b.total-a.total)[0];
}

export function nextCheckDate(row: Pick<LearningCheck,"submittedAt"|"result"|"reviewedAt">) {
  const result = resultOf(row);
  if (!row.submittedAt || !result) return null;
  const from = result.focus ? row.reviewedAt : row.submittedAt;
  return from ? new Date(+from + (result.focus || result.nextTopic ? 1 : 7)*86400000) : null;
}

export function latestCheck(userId:string, scope:string) {
  return prisma.learningCheck.findFirst({where:{userId,scope}, orderBy:[{startedAt:"desc"},{id:"desc"}]});
}

export const diagnosticQuestionFilter = {
  active: true, status: "PUBLISHED", reviewStatus: "REVIEWED", type: "SINGLE_CHOICE",
  figure: null, explanation: {not: null}, subject: {active:true,status:"PUBLISHED"},
  AND: [
    {OR:[{sourceType:"ADMIN_CREATED"},{approvedById:{not:null},approvedAt:{not:null}}]},
    {options:{some:{active:true,isCorrect:true}}},
    {options:{some:{active:true,isCorrect:false}}},
  ],
} satisfies Prisma.QuestionWhereInput;

export function eligibleQuestionFilter():Prisma.QuestionWhereInput {
  if(!verifiedRollout()) return diagnosticQuestionFilter;
  const {AND,...base}=diagnosticQuestionFilter;
  return {...base,AND:[{OR:[...AND[0].OR!,{sourceType:"AI_GENERATED",bankCheck:{passed:true}}]},...AND.slice(1)]};
}

// Different disciplines under the same exam ID must never be sampled together.
export function selectedCategories(target?: Pick<CandidateExam,"code"|"parts"|"restrictToSelectedPapers"> | null) {
  if (!target) return undefined;
  if (!target.restrictToSelectedPapers && !singlePaperChoice(target.code) &&
      target.code !== "CUET" && target.code !== "CUET_UG") return undefined;
  return {in:[...new Set(target.parts.flatMap(p=>p.sections.map(s=>s.name)))]};
}
export async function examCheckItems(tx: Prisma.TransactionClient, userId: string, examId:string, past: CheckItem[], focus:string, level="INTERMEDIATE", focusField: "subject" | "topic" = "topic", limit=5, target?:Pick<CandidateExam,"code"|"parts"|"restrictToSelectedPapers">|null) {
  const used = new Set(past.map(q => q.stem.trim().toLowerCase()));
  const rows = await tx.question.findMany({
    where:{...eligibleQuestionFilter(),id:{notIn:past.map(q=>q.id)},
      userAnswers:{none:{attempt:{userId}}},attempts:{none:{userId}},
      exams:{some:{examId,active:true,status:"PUBLISHED",category:selectedCategories(target)}},
      ...(focus && focusField === "subject" ? {subject:{name:focus,active:true,status:"PUBLISHED"}} : focus ? {OR:[{topic:{title:focus}},{topicId:null,syllabusRef:focus},{topicId:null,chapter:{title:focus}},{topicId:null,chapterId:null,subject:{name:focus}}]} : {})},
    select:{id:true,sourceType:true,syllabusRef:true,text:true,explanation:true,difficulty:true,subject:{select:{name:true}},topic:{select:{title:true}},chapter:{select:{title:true}},
      options:{where:{active:true},orderBy:{order:"asc"},select:{text:true,isCorrect:true}}},
    orderBy:{id:"asc"},take:Math.max(200,limit*3),
  });
  const approved=verifiedRollout()?await approvedInventory(tx,rows.filter(r=>r.sourceType==="AI_GENERATED").map(r=>r.id)):null;
  const groups = new Map<string,CheckItem[]>();
  const preferred=level==="BEGINNER" ? "EASY" : level==="INTERMEDIATE" ? "MEDIUM" : "HARD";
  rows.sort((a,b)=>Number(b.difficulty===preferred)-Number(a.difficulty===preferred));
  for (const q of rows) {
    if(approved && q.sourceType==="AI_GENERATED" && !approved.has(q.id))continue;
    const stem = q.text.trim().toLowerCase();
    if (used.has(stem) || !q.explanation?.trim() || q.options.length<2 || q.options.filter(o=>o.isCorrect).length!==1) continue;
    used.add(stem);
    const topic = q.topic?.title ?? q.syllabusRef ?? q.chapter?.title ?? q.subject.name;
    const item = {id:q.id, subject:q.subject.name, topic, chapter:q.chapter?.title ?? topic, difficulty:q.difficulty, stem:q.text, options:q.options.map(o=>o.text), key:q.options.findIndex(o=>o.isCorrect), explanation:q.explanation};
    const group = groups.get(q.subject.name) ?? [];
    group.push(item);
    groups.set(q.subject.name, group);
  }
  const items: CheckItem[] = [];
  for (let i=0; items.length<limit; i++) {
    const round = [...groups.values()].flatMap(group => group[i] ? [group[i]] : []);
    if (!round.length) break;
    items.push(...round.slice(0,limit-items.length));
  }
  return items;
}
