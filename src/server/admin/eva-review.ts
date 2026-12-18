import { z } from "zod";
import { calendarDay, shiftDay } from "@/shared/study-calendar";

// Report only observations about product usage. A skipped question cannot tell us
// whether someone is anxious, confident, distracted or unfamiliar with the topic.
export const signals = {
  practice: ["Exam preparation", "missed at least 4 in 10 attempted questions across 10 or more attempts"],
  pacing: ["Time management", "left at least a quarter of a paper unanswered"],
  revision: ["Mistake follow-up", "have at least three overdue revision items"],
  planning: ["Study habits", "completed fewer than half of at least four scheduled goals"],
  reasoning: ["Reasoning practice", "started at least two Brain Studio retries"],
  review: ["Assessment feedback", "submitted an assessment without marking the review complete"],
  assessment: ["Assessment completion", "started an assessment over a day ago and haven’t submitted it"],
  upcoming: ["Exam readiness", "have an exam within 30 days and no submitted paper for it in the past week"],
  return: ["Confidence and consistency", "practised in the preceding week but recorded no study activity this week"],
  guidance: ["Student support", "sent at least two support or feedback requests"],
  reliability: ["EVA reliability", "encountered at least two unsuccessful AI requests"],
  missed: ["Training schedule", "missed at least two scheduled papers"],
} as const;
export type Signal = keyof typeof signals;
const names=Object.keys(signals) as Signal[];
const signal=z.enum(names);
export const summarySchema=z.object({
  students:z.number().int().nonnegative(),
  active:z.number().int().nonnegative(),
  patterns:z.array(z.object({signal,count:z.number().int().positive()})),
});
export type Summary=z.infer<typeof summarySchema>;
export const responseSchema=z.object({
  suggestions:z.array(z.object({
    signal,
    title:z.string().trim().min(4).max(85),
    change:z.string().trim().min(15).max(400),
    measure:z.string().trim().min(8).max(200),
  }).strict()),
}).strict();
export type Suggestion=z.infer<typeof responseSchema>["suggestions"][number];

export function reviewWindow(now:Date) {
  const day=calendarDay(now,"Asia/Kolkata");
  const start=shiftDay(day,-7);
  const midnight=(date:string)=>new Date(date+"T00:00:00+05:30");
  return {day, start, previous:midnight(shiftDay(day,-14)), from:midnight(start), end:midnight(day),
    yesterday:midnight(shiftDay(day,-1)), date:new Date(day), firstDate:new Date(start), horizon:new Date(shiftDay(day,30))};
}

type Observation={
  papers:{correctCount:number;incorrectCount:number;unansweredCount:number}[];
  attempts:number;wrong:number;goals:number;done:number;overdue:number;
  unreviewed:boolean;unfinished:boolean;nearWithoutPaper:boolean;retries:number;missed:number;
  help:number;failures:number;otherStudy:boolean;previousStudy:boolean;
};

export function countLearner(summary:Summary, row:Observation) {
  summary.students++;
  const studying=!!(row.otherStudy || row.papers.length || row.attempts || row.done || row.retries || row.unreviewed);
  if(studying) summary.active++;
  let wrong=row.wrong,attempts=row.attempts,pacing=false;
  for(const paper of row.papers){
    const answered=paper.correctCount+paper.incorrectCount;
    const total=answered+paper.unansweredCount;
    wrong+=paper.incorrectCount;
    attempts+=answered;
    if(total>=4 && paper.unansweredCount*4>=total) pacing=true;
  }
  const found:Record<Signal,boolean>={
    practice:attempts>=10 && wrong*10>=attempts*4,
    pacing, revision:row.overdue>=3, planning:row.goals>=4 && row.done*2<row.goals,
    reasoning:row.retries>=2, review:row.unreviewed, assessment:row.unfinished,
    upcoming:row.nearWithoutPaper, return:row.previousStudy && !studying,
    guidance:row.help>=2,reliability:row.failures>=2,missed:row.missed>=2,
  };
  for(const key of names) if(found[key]){
    const item=summary.patterns.find(p=>p.signal===key);
    if(item) item.count++;
    else summary.patterns.push({signal:key,count:1});
  }
}

// Only the allowlisted pattern labels and broad frequency bands may leave the server.
// Never interpolate learner text, identifiers, exact counts, answers or messages.
export function reviewPrompt(summary:Summary, recent:Signal[]) {
  const patterns=summary.patterns.map(({signal,count})=>({
    signal, observation:signals[signal][1],
    frequency:summary.students<5 ? "observed" : count/summary.students>=0.3 ? "common" : "occasional",
    recentlySuggested:recent.includes(signal),
  }));
  return JSON.stringify({window:"Past seven full days",patterns});
}

export function validateIdeas(raw:unknown,summary:Summary) {
  const ideas=responseSchema.parse(raw).suggestions;
  if(ideas.length>3 || new Set(ideas.map(i=>i.signal)).size!==ideas.length ||
     ideas.some(i=>!summary.patterns.some(p=>p.signal===i.signal)))
    throw new Error("Unsupported recommendation");
  return ideas;
}
