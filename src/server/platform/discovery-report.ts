import { itemsOf, resultOf, type CheckItem } from "./learning-check";
import type { Discovery } from "./discovery";
import { runOf, type Run, type Policy, plusDays, type Answers } from "@/shared/discovery";

type Components = Record<keyof Policy["weights"],number|null>;
export function preparationIndex(values:Components,weights:Policy["weights"]) {
  const keys=Object.keys(weights) as (keyof Components)[];
  if(keys.some(k=>values[k]===null || !Number.isFinite(values[k]))) return null;
  return Math.round(keys.reduce((sum,key)=>sum+weights[key]*Math.max(0,Math.min(100,values[key]!)),0)/100);
}
const percent=(correct:number,total:number)=>total?Math.round(correct*100/total):null;
const mean=(values:number[])=>values.length?Math.round(values.reduce((a,b)=>a+b,0)/values.length):null;

export function evidence(state:Discovery) {
  const {config,papers,completed,attempted,day,today,scope,rules}=state;
  const academic=scope!=="general";
  const checks=completed.filter(row=>row.kind!=="PAPER_REVIEW");
  const broad=checks.find(row=>itemsOf(row).length>=25);
  const coverage=broad && resultOf(broad);
  const sampledSubjects=state.subjects.filter(s=>coverage?.subjects.some(t=>t.name===s.subject.name)).length;
  const coverageFraction=state.subjects.length ? sampledSubjects/state.subjects.length : null;
  const full=papers.filter(p=>config && p.correctCount+p.incorrectCount+p.unansweredCount===config.totalQuestions);
  const comparable=full.filter(p=>p.correctCount+p.incorrectCount>0);
  const timed=full.filter(p=>p.timeTakenSeconds>0 && p.dailyExam.durationMinutes>0);
  const keep=checks.filter(row=>runOf(row)?.activity==="retention");
  const corrected=checks.filter(row=>runOf(row)?.activity==="correction" && resultOf(row)?.comparison);
  function sample(rows:typeof checks) {
    const n=rows.reduce((sum,row)=>sum+(resultOf(row)?.total??0),0);
    return n<3?null:percent(rows.reduce((sum,row)=>sum+(resultOf(row)?.correct??0),0),n);
  }
  const days=new Set(attempted.filter(p=>p.day>=plusDays(today,-13)).map(p=>p.day));
  const values:Components={
    knowledge:academic && coverage && coverageFraction!==null ? percent(coverage.correct*coverageFraction,coverage.total):null,
    accuracy:comparable.length>=2?percent(comparable.reduce((n,p)=>n+p.correctCount,0),comparable.reduce((n,p)=>n+p.correctCount+p.incorrectCount,0)):null,
    retention:sample(keep),
    speed:timed.length>=2?mean(timed.map(p=>Math.min(100,p.dailyExam.durationMinutes*6000/p.timeTakenSeconds)*(p.correctCount+p.incorrectCount)/(p.correctCount+p.incorrectCount+p.unansweredCount))):null,
    mocks:full.length>=2?mean(full.map(p=>Number(p.scorePercent))):null,
    revision:sample(corrected),
    consistency:attempted.some(p=>p.day<=plusDays(today,-13))?Math.round(days.size/14*100):null,
  };
  const index=academic?preparationIndex(values,rules.weights):null;
  const repeated=new Map<string,number>();
  for (const paper of papers.slice(0,10)){
    for(const [name,topic] of Object.entries((paper.topicBreakdown??{}) as Record<string,{incorrect:number}>)){
      if(topic?.incorrect>0 && name!=="Unmapped topic") repeated.set(name,(repeated.get(name)??0)+1);
    }
  }
  const repeat=[...repeated].filter(([,n])=>n>1).sort((a,b)=>b[1]-a[1])[0];
  const punctual=papers.filter(p=>day(p.submittedAt!)===p.dailyExam.scheduledDate.toISOString().slice(0,10)).length;
  const sampleCounts={knowledge:coverage?.total??0,accuracy:comparable.length,retention:keep.length,speed:timed.length,
    mocks:full.length,revision:corrected.length,consistency:days.size};
  return {values,index,sampleCounts,repeat,punctual,days:days.size,sampledSubjects};
}

export function analyse(items:CheckItem[],answers:number[],run:Run) {
  const wasRight=(i:number)=>items[i].key===answers[i];
  const skipped=answers.filter(a=>a<0).length;
  const fast=run.times.filter((t,i)=>t<run.seconds*.25 && !wasRight(i) && answers[i]>=0).length;
  const slow=run.times.filter((t,i)=>t>run.seconds*1.25 && wasRight(i)).length;
  const accuracy=percent(items.filter((_,i)=>wasRight(i)).length,answers.length-skipped);
  const by=(field:"difficulty"|"chapter")=>[...new Set(items.map(q=>q[field]).filter(Boolean))].map(label=>{
    const set=items.flatMap((q,i)=>q[field]===label?[i]:[]);
    return {label,correct:set.filter(wasRight).length,total:set.length};
  });
  return {skipped,fast,slow,accuracy,seconds:mean(run.times),chapters:by("chapter"),difficulty:by("difficulty")};
}
export function trainingSteps(state:Discovery,items:CheckItem[],answers:number[],run:Run,focus:string) {
  const {profile,scope,tier}=state;
  const preferences:Answers={...profile.answers,...profile.exams[scope]?.answers};
  const scores=analyse(items,answers,run);
  const stats=evidence(state);
  const subject=focus || stats.repeat?.[0] || items[0]?.topic || "your latest topic";
  const brief=preferences.time==="Under 30 minutes" || preferences.support==="A small win" ||
    preferences.confidence==="Finding my feet" || preferences.motivation==="It’s hard to start" || (state.papers.length>0 && stats.days<3);
  const steps:string[]=[];
  if(brief) steps.push("Start with one worked example in "+subject+". Keep the first session to ten minutes to make it easier to return tomorrow.");
  if(run.activity==="brain"){
    steps.push(focus?"Try another "+subject.toLowerCase()+" exercise in your next round. Compare the same difficulty.":"Try the next round when it opens and compare your response times.");
    steps.push("Open the assessment for your chosen exam to check subject knowledge separately.");
    return steps;
  }
  if(run.reason==="Calculation error") steps.push("Redo the calculation in "+subject+" on paper. Check the sign and units separately.");
  if(run.reason==="I missed a detail" || scores.fast) steps.push("Underline the condition in each question before choosing. Check quick misses against the explanation.");
  if(run.reason==="I guessed" || scores.skipped) steps.push("Use two passes. Answer familiar questions first, then return to skipped ones and rule out options.");
  if(run.reason==="I forgot the method" || preferences.challenge==="Remembering topics later" || run.activity==="retention") steps.push("Recall the method for "+subject+" without notes tomorrow, then again in three days.");
  if(focus || stats.repeat) steps.push("Review the worked explanation for "+subject+". Cover it, name the rule and solve it again before the fresh topic check.");
  if(stats.repeat) steps.push("You missed "+stats.repeat[0]+" on "+stats.repeat[1]+" recent papers. Write one reason for each miss in your notes.");
  if(scores.slow || run.reason==="I ran out of time") steps.push("You need a pacing check. Time three questions at about "+run.seconds+" seconds each, then compare accuracy.");
  if(preferences.support==="Help staying focused" || preferences.challenge==="Finding uninterrupted time") steps.push("Try the optional attention task in the next Brain Studio check before a short study block.");
  if(!focus && (scores.accuracy??0)>=85) steps.push("This sample went well. Try a harder set in "+subject+" and check whether your accuracy holds.");
  if(tier==="pro") {
    const brain=state.brain[0] && resultOf(state.brain[0]);
    if(brain?.focus) steps.push("Your latest Brain Studio check included a miss in "+brain.focus+". Repeat that task at the same level before comparing speed.");
    steps.push("After the next paper, compare skips and marks lost. Adjust your second pass before increasing the number of papers.");
  }
  if(preferences.resources==="Limited access") steps.push("Copy one worked example while online so you can practise it offline later.");
  if(preferences.space==="Shared space") steps.push("Try one uninterrupted ten-minute block before you add another set.");
  const intensity=brief || (scores.accuracy??0)<60 ? "one short set a day before increasing difficulty" : "one timed paper on each available study day";
  steps.push("For your current pace, aim for "+intensity+(preferences.timing?" ("+preferences.timing.toLowerCase()+")":"")+". Review your schedule "+(tier==="pro"?"weekly.":"monthly."));
  return steps;
}
