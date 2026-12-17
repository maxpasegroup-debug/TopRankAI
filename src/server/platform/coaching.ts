import { createHash } from "node:crypto";
import { z } from "zod";
import type { Discovery } from "./discovery";
import { analyse, evidence, trainingSteps } from "./discovery-report";
import { itemsOf, resultOf } from "./learning-check";
import { runOf, type Coaching, type Interview } from "@/shared/discovery";
import { explanationGuidance } from "@/shared/exam-day";

// Only share instructional choices, never a full interview, prior rank, or another exam's profile.
export function teachingPreferences(profile:Interview, scope:string, prior:unknown) {
  const study = profile.answers;
  const check = profile.exams[scope]?.answers;
  const saved = prior && typeof prior==="object" ? prior as {kind?:string;confidence?:string;experience?:string} : {};
  const attempt = check?.attempt ? check.attempt==="First attempt" ? "first" : "returning" : saved.kind;
  const confidence = check?.confidence ?? saved.confidence;
  const coaching = [
    explanationGuidance(null,{kind:attempt,confidence,experience:saved.experience}),
    confidence==="Confident" && "Build on familiar techniques and check understanding with one application.",
    study.format==="Worked examples" && "Show a worked example.",
    study.format==="Reviewing explanations" && "Explain the reasoning behind the most likely mistake.",
    study.format==="Short practice sets" && "Keep each worked solution brief.",
    study.challenge==="Solving within the time limit" && "Include a quick, reliable time-saving check.",
    study.challenge==="Remembering topics later" && "End with one recall cue.",
    study.challenge==="Understanding new concepts" && "Define the key concept before using it.",
    check?.support==="A small win" && "Begin with one manageable action.",
    check?.support==="A harder challenge" && "Point out a subtle application.",
    check?.support==="Help staying focused" && "Give one focused task at a time.",
    (check?.support==="Less exam pressure" || check?.support==="Encouragement after a setback" || check?.motivation==="It’s hard to start") && "Keep the tone gentle and give a low-pressure starting point.",
  ].filter(Boolean).join(" ");
  return {coaching, availableTime:study.time, preferredTime:study.timing, aim:study.priority,
    language:study.language==="Another language"?undefined:study.language, format:study.format,
    practiceRoutine:study.routine, reviewPreference:study.revision,
    shortBlocks:study.space==="Shared space" || study.space==="On the move" || study.busy==="Most of the day" || study.challenge==="Finding uninterrupted time",
    preferOffline:study.resources==="Limited access" || study.resources==="Books or printed notes",
    introductoryExamples:study.education==="In school" || study.past==="I needed more support" || check?.score==="Under 40%" || check?.score==="40–59%" };
}

// Reorder only within the current section's official syllabus. Rotate the other batches as usual.
export function focusFirst<T extends {title:string}>(topics:T[], start:number, focus:string|undefined) {
  if (!topics.length) return [];
  const offset=start%topics.length;
  const rotated=[...topics.slice(offset), ...topics.slice(0,offset)];
  const index=focus ? rotated.findIndex(t=>t.title.trim().toLowerCase()===focus.trim().toLowerCase()) : -1;
  if(index>0) rotated.unshift(...rotated.splice(index,1));
  return rotated;
}

export function coachingRequest(state:Discovery) {
  const {scope,tier,rules,profile,dream,completed,attempted}=state;
  if(tier==="free" || dream?.waitingForResult) return null;
  const model=tier==="pro"?rules.proModel:rules.standardModel;
  if(model==="Rules only") return null;
  const row=completed[0], result=resultOf(row), run=runOf(row);
  const preferences=teachingPreferences(profile,scope,dream?.priorAttempt);
  if(!result && !profile.completed && !profile.exams[scope]?.completed && !state.startingPoint) return null;
  const items=row ? itemsOf(row) : [];
  const answers=(row?.answers??[]) as number[];
  const details=run && items.length ? analyse(items,answers,run) : null;
  const stats=evidence(state);
  const options=run && result && items.length ? trainingSteps(state,items,answers,run,result.focus) : [
    "Read the instructions and complete one practice question at your own pace.",
    "Choose a quiet time to check your starting point.",
    "Use a short practice block and review one explanation.",
  ];
  const prompt=JSON.stringify({
    exam:dream?.exam.shortName||dream?.exam.name||"Brain Studio", level:dream?.level,
    startingPoint:state.startingPoint, reviewPace:dream?.plan?.intensity,
    target:dream?.date, plannedPapers:dream?.target?.papersPerDay, revisionMinutes:dream?.target?.dailyMinutes,
    preferences, activity:run?.activity, tasksCheckedByLearner:run?.plan?.done.length,
    recentCorrect:completed.slice(1,4).map(r=>{
      const check=resultOf(r);
      return {activity:runOf(r)?.activity,correct:check?.correct,total:check?.total};
    }),
    current:result && {correct:result.correct,total:result.total,topics:result.topics.slice(0,10),
      focus:result.focus,comparison:result.comparison,quickMisses:details?.fast,skipped:details?.skipped,
      slowCorrect:details?.slow,secondsPerAnswer:details?.seconds,difficulty:details?.difficulty,
      studentReason:run?.reason},
    recentPaperAccuracy:attempted.slice(0,5).map(p=>p.accuracy), repeatedTopic:stats.repeat,
    practiceDaysInTwoWeeks:stats.days, options,
  });
  const fingerprint=createHash("sha256").update(JSON.stringify([scope,tier,model,row?.id,prompt])).digest("hex");
  const previous=profile.coaching?.[scope];
  const cached=previous?.fingerprint===fingerprint ? previous : undefined;
  return {fingerprint,model,prompt,options,cached};
}

// EVA can prioritise an available action. Scoring, question keys and the schedule stay server-owned.
export const insightSchema=(count:number)=>z.object({
  insight:z.string().trim().min(10).max(420).refine(s=>!/(https?:|www\.|\bIQ\b|\bdiagnos(?:is|ed|es|e)\b|\bguarantee|\bpredicted rank)/i.test(s)),
  priority:z.number().int().min(0).max(count-1),
}).strict();

export function prioritise(steps:string[], coaching?:Coaching) {
  const first=coaching?.priority;
  if(!first || !steps.includes(first)) return steps;
  return [first,...steps.filter(s=>s!==first)];
}
