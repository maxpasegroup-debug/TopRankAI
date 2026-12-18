import { experiments } from "./review-gaps";
import { z } from "zod";
import { calendarDay, shiftDay } from "@/shared/study-calendar";

export const signals = {
  recovery:["Service recovery",experiments.recovery.evidence],
  replay:["Game completion",experiments.replay.evidence],
  followup:["Recall after correction",experiments.followup.evidence],
  practice: ["Accuracy", "At least 40% wrong across ten or more attempts"],
  pacing: ["Time management", "At least a quarter of one paper left unanswered"],
  mistakes: ["Recurring mistakes", "Errors on the same topic across multiple papers"],
  revision: ["Revision", "Three or more overdue revision items"],
  planning: ["Study habits", "Fewer than half of four or more goals completed"],
  reasoning: ["Reasoning practice", "Two or more Brain Studio retries"],
  review: ["Assessment feedback", "Assessment submitted without a completed review"],
  assessment: ["Assessment completion", "Assessment left unfinished for over a day"],
  upcoming: ["Exam readiness", "Exam within 30 days with no paper for it this week"],
  return: ["Consistency", "Practised last week with no study activity this week"],
  guidance: ["Support", "Multiple support or feedback requests"],
  reliability: ["EVA reliability", "Multiple unsuccessful AI requests"],
  missed: ["Training schedule", "Multiple missed or expired papers"],
  progress: ["Progress", "Higher accuracy than last week"],
  decline: ["Accuracy trend", "Lower accuracy than last week"],
  learning: ["Study experience", "Study activity recorded this week"],
} as const;

export type Signal = keyof typeof signals;
const signal = z.enum(Object.keys(signals) as Signal[]);
const count = z.number().int().nonnegative();
const score = z.object({ correct:count, attempted:count });
export const evidenceSchema = z.object({
  current:score, previous:score, papers:count, skipped:count, missed:count,
  assessments:score, checks:count, due:count, done:count, goals:count,
  games:count, retries:count, sessions:count, active:z.boolean(),
  topic:z.object({title:z.string(), missed:count, papers:count}).nullable(),
  exams:z.array(z.object({name:z.string(), papers:count, days:z.number().int().nullable(), score})),
  signals:z.array(signal),gaps:z.array(z.enum(["pacing","recovery","replay","followup","review"])).default([]),
});
export type Evidence = z.infer<typeof evidenceSchema>;

export const responseSchema = z.object({
  performance:z.string().trim().min(8).max(400),
  nextStep:z.string().trim().min(8).max(350),
  improvement:z.object({
    signal, change:z.string().trim().min(8).max(400), measure:z.string().trim().min(8).max(200),
  }).strict().nullable(),
}).strict();
export type Advice = z.infer<typeof responseSchema>;

export function reviewWindow(now:Date,cutoff=new Date(0),retired:string[]=[]) {
  const day=calendarDay(now,"Asia/Kolkata");
  const start=shiftDay(day,-7);
  const midnight=(date:string)=>new Date(date+"T00:00:00+05:30");
  const clamp=(time:Date)=>new Date(Math.max(+cutoff,+time));
  return {cutoff,retired,day, start, previous:clamp(midnight(shiftDay(day,-14))), from:clamp(midnight(start)), end:midnight(day),
    yesterday:midnight(shiftDay(day,-1)), date:new Date(day), firstDate:new Date(start), horizon:new Date(shiftDay(day,30))};
}

export function accuracy(score:Evidence["current"]) {
  return score.attempted ? Math.round(100*score.correct/score.attempted) : null;
}

export function changeInAccuracy({current,previous}:Pick<Evidence,"current"|"previous">) {
  return Math.min(current.attempted,previous.attempted)>=10 ? accuracy(current)!-accuracy(previous)! : null;
}

function scoreBand(result:Evidence["current"]) {
  const value=accuracy(result);
  if(value===null) return "no answers";
  if(result.attempted<5) return "too few answers to judge";
  return value>=80 ? "at least 80%" : value>=60 ? "60 to 79%" : "below 60%";
}

// Build each provider request from fixed vocabulary only. Names, IDs, exam names,
// exact results, topic titles, messages and student-authored text stay on the server.
export function studentPrompt(facts:Evidence) {
  const trend=changeInAccuracy(facts);
  const frequency=(n:number)=>n===0?"none":n===1?"one":"several";
  return JSON.stringify({
    period:"last seven complete days compared with the preceding seven",
    accuracy:scoreBand(facts.current),
    trend:trend===null?"insufficient samples":trend>0?"higher":trend<0?"lower":"unchanged",
    papers:frequency(facts.papers), assessments:scoreBand(facts.assessments),
    games:frequency(facts.games), sessions:frequency(facts.sessions), overdue:frequency(facts.due),
    goalCompletion:facts.goals===0?"no goals":facts.goals===facts.done?"all":facts.done?"some":"none",
    examPractice:facts.exams.map(exam=>({
      timing:exam.days===null?"no upcoming date":exam.days<=7?"within a week":exam.days<=30?"within a month":"later",
      papers:frequency(exam.papers),accuracy:scoreBand(exam.score),
    })),
    skipped:frequency(facts.skipped), recurringErrors:facts.topic ? frequency(facts.topic.papers) : "none",
    missedPapers:frequency(facts.missed), retries:frequency(facts.retries),
    eligibleExperiments:facts.gaps.map(key=>({signal:key,...experiments[key]})),
    observations:facts.signals.map(key=>({signal:key,fact:signals[key][1]})),
  });
}

export function validateAdvice(raw:unknown, facts:Evidence) {
  const advice=responseSchema.parse(raw);
  if(advice.improvement){
    const key=facts.gaps.find(k=>k===advice.improvement?.signal);
    if(!key) return {...advice,improvement:null};
    // Site changes and measurements come only from the reviewed gap catalogue.
    return {...advice,improvement:{signal:key,change:experiments[key].change,measure:experiments[key].measure}};
  }
  return {...advice,improvement:null};
}
