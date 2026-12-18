import type { Prisma, LearningCheck } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { evaRevision } from "@/server/ai/eva-policy";
import { requiresSelection, singlePaperChoice } from "@/shared/paper-choices";
import { balance } from "./training-wallet";
import { localDateKey } from "./utils";
import { getDreamBook } from "./studio-dreams";
import { GENERAL, resultOf, itemsOf, examCheckItems } from "./learning-check";
import { activities, defaultPolicy, type Policy, type Tier, type Activity, type Run, runOf, profileOf, plusDays, creditQuote } from "@/shared/discovery";
import { levels, covers } from "@/shared/assessment-levels";
import { recommend, skillsRound } from "./discovery-rules";

export const jsonValue=(data:unknown)=> JSON.parse(JSON.stringify(data)) as Prisma.InputJsonValue;
export async function policy(db:Prisma.TransactionClient) {
  const rules=(await db.assessmentPolicy.findUnique({where:{id:"current"}}))?.rules as unknown as Policy ?? defaultPolicy;
  return evaRevision() ? {...rules,prices:{...rules.prices,strategy:0,intensive:0}} : rules;
}
export async function memberTier(db:Prisma.TransactionClient,userId:string):Promise<Tier> {
  const sub=await db.subscription.findUnique({where:{userId}});
  return !balance(sub).current ? "free" : sub?.plan==="PRO_MONTHLY"?"pro":"standard";
}
export function kindOf(row:LearningCheck):Activity {
  return runOf(row)?.activity ?? (row.scope===GENERAL ? "brain" : row.kind==="BASELINE" ? "initial" : "correction");
}

export async function discover(db:Prisma.TransactionClient,userId:string,book:Awaited<ReturnType<typeof getDreamBook>>,scope:string) {
  const dream=book.dreams.find(d=>d.code===scope);
  if(scope!==GENERAL && !dream) throw Error("Choose an active dream.");
  const [policyRules,tier,student,rows,other,config,papers,brain,subjects,account]=await Promise.all([
    policy(db),memberTier(db,userId),
    db.studentProfile.findUnique({where:{userId},select:{assessmentProfile:true}}),
    db.learningCheck.findMany({where:{userId,scope},orderBy:[{startedAt:"desc"},{id:"desc"}]}),
    db.learningCheck.findFirst({where:{userId,scope:{not:GENERAL},kind:"BASELINE"},select:{id:true}}),
    dream ? db.examConfiguration.findUnique({where:{examId:dream.exam.id}}) : null,
    dream ? db.examAttempt.findMany({where:{userId,examId:dream.exam.id,status:"SUBMITTED",submittedAt:{not:null},dailyExam:{slot:{gte:0,lt:1000}}},
      orderBy:{submittedAt:"desc"},take:120,select:{submittedAt:true,correctCount:true,incorrectCount:true,unansweredCount:true,scorePercent:true,
        timeTakenSeconds:true,negativeMarks:true,topicBreakdown:true,dailyExam:{select:{durationMinutes:true,scheduledDate:true}}}}) : [],
    db.learningCheck.findMany({where:{userId,scope:GENERAL,submittedAt:{not:null}},orderBy:{startedAt:"desc"},take:30}),
    dream ? db.examSubject.findMany({where:{examId:dream.exam.id,active:true,status:"PUBLISHED",subject:{active:true,status:"PUBLISHED"}},select:{subject:{select:{name:true}}}}) : [],
    db.user.findUnique({where:{id:userId},select:{education:true,preferredLanguage:true}}),
  ]);
  const completed=rows.filter(row=>row.submittedAt);
  const day=(time:Date)=>localDateKey(time,book.timezone);
  const today=day(new Date());
  const level=levels[tier];
  const rules:Policy={...policyRules,days:{...policyRules.days,weekly:7,monthly:level.days,retention:tier==="pro"?7:14,brain:level.brainDays??0}};
  const qualifying=(row:LearningCheck)=>covers(runOf(row)?.tier??"free",tier);
  const history=completed.filter(row=>row.kind!=="PAPER_REVIEW" && !runOf(row)?.sample && qualifying(row)).map(row=>({activity:kindOf(row),day:day(row.submittedAt!),target:runOf(row)?.date,
    focus:resultOf(row)?.focus || resultOf(row)?.nextTopic,reviewed:row.reviewedAt?day(row.reviewedAt):undefined}));
  const attempted=papers.filter(p=>p.correctCount+p.incorrectCount>0).map(p=>({
    day:day(p.submittedAt!),accuracy:Math.round(100*p.correctCount/(p.correctCount+p.incorrectCount))
  }));
  const recentBrain=brain.find(qualifying);
  const brainDate=recentBrain ? level.brainDays===null?null:plusDays(day(recentBrain.submittedAt!),level.brainDays) : today;
  const next=scope===GENERAL ? {activity:"brain" as const,title:activities.brain,reason:"Let’s try a few memory, attention and reasoning exercises.",day:brainDate??"9999-12-31"}
    : recommend({tier,history,today,target:dream?.date,other:!!other,papers:attempted,rules});
  const active=rows.find(row=>!row.submittedAt);
  const price=creditQuote(rules,tier,next.activity);
  const profile=profileOf(student?.assessmentProfile);
  if(account?.education) profile.answers.education??=account.education;
  const language:Record<string,string>={en:"English",hi:"Hindi",ml:"Malayalam",ta:"Tamil",te:"Telugu",kn:"Kannada",bn:"Bengali"};
  if(account && language[account.preferredLanguage]) profile.answers.language??=language[account.preferredLanguage];
  const prior=dream?.priorAttempt as {confidence?:string;kind?:string}|null;
  if(dream && prior) {
    const section=profile.exams[scope]??={answers:{},position:0};
    if(prior.kind) section.answers.attempt??=prior.kind==="first"?"First attempt":"I’ve taken it before";
    if(prior.confidence) section.answers.confidence??=prior.confidence;
  }
  const priorStudy=resultOf(brain[0]);
  for(const key of ["circumstances","format","challenge"] as const)
    if(priorStudy?.[key]) profile.answers[key]??=priorStudy[key]!;
  return {userId,scope,dream,brainDate,dreamCount:book.dreams.length,startingPoint:book.startingPoint,history,next,tier,rules,profile,price,config,rows,completed,active,today,day,papers,brain,attempted,subjects};
}
export type Discovery = Awaited<ReturnType<typeof discover>>;

export function missingAssessmentPaper(dream:Discovery["dream"]) {
  if (!dream) return false;
  if (singlePaperChoice(dream.code)) return dream.target?.parts.length !== 1;
  return requiresSelection(dream.code, dream.exam.parts) && !dream.target?.parts.length;
}

export async function prepare(db:Prisma.TransactionClient,state:Discovery,enqueue=false) {
  const {userId,dream,next,rows,completed,config,tier,price,today}=state;
  const activity=next.activity;
  const base:Run={activity,tier,cost:price,version:1,seconds:60,times:[],target:5,adaptive:false,anchors:[]};
  if(!dream) {
    const prior=completed[0] && resultOf(completed[0]);
    const hard=!!prior && prior.correct>=4;
    const seed=Array.from(userId+today).reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))|0,1);
    const items=skillsRound(seed,tier,hard);
    return {items,pending:false,availability:"ready" as const,requested:items.length,run:{...base,target:items.length}};
  }
  if (missingAssessmentPaper(dream)) {
    // Never mix classes or enqueue a shared diagnostic with no selected paper.
    return {items:[],pending:false,availability:"selection" as const,requested:levels[tier].questions,run:{...base,target:0}};
  }
  const previous=completed.map(resultOf).filter(r=>!!r);
  const last=previous[0];
  const narrow=activity==="retention" || activity==="correction";
  const focus=narrow ? last?.focus || last?.nextTopic || previous.find(r=>r.focus)?.focus || last?.topics[0]?.name || "" : "";
  const target=activity==="weekly"?10:activity==="correction"?5:activity==="retention"?8:
    levels[tier].questions;
  const past=rows.flatMap(itemsOf);
  const field=last?.focusField==="subject" && last.focus===focus?"subject":"topic";
  let items=await examCheckItems(db,userId,dream.exam.id,past,focus,dream.level,field,target*3,dream.target);
  // Preserve a small common block on broad reassessments, never on fresh corrective work.
  const baseline=completed.filter(row=>!runOf(row)?.sample && ["initial","additional"].includes(kindOf(row))).at(-1);
  let anchors=items.slice(0,Math.min(5,target));
  if(baseline && activity==="monthly" && runOf(baseline)?.tier===tier) {
    const ids=runOf(baseline)?.anchors??[];
    const common=itemsOf(baseline).filter(item=>ids.includes(item.id));
    if(common.length && items.length) {
      const published=await examCheckItems(db,userId,dream.exam.id,[],"",dream.level,"topic",150,dream.target);
      const valid=common.flatMap(old=>published.filter(q=>q.id===old.id && q.stem===old.stem && q.key===old.key && q.options.join("\n")===old.options.join("\n")));
      anchors=valid.slice(0,Math.min(5,items.length));
      items=[...anchors,...items];
    }
  }
  let availability:"pending"|"short"|"retry"|"limited"|"ready"=items.length>=target?"ready":"limited";
  if(items.length<target && !dream.exam.guideOnly){
    const {supplement}=await import("./assessment-bank");
    availability=await supplement(db,dream.exam.id,today,focus,field,items,past,target,enqueue,dream.target?.parts.map(p=>p.code));
  }
  const seconds=config ? Math.round(config.durationMinutes*60/Math.max(1,config.totalQuestions)) : 60;
  const run:Run={...base,focus,date:dream.date,seconds:Math.max(10,seconds),target:Math.min(target,items.length),
    anchors:narrow?[]:anchors.map(q=>q.id),adaptive:activity!=="weekly" || tier==="pro"};
  // A short sample is always free. It cannot fill in a missing full baseline.
  if(items.length<target) { run.cost=0; run.sample=true; }
  return {run,items,pending:availability==="pending",availability,requested:target};
}

export const discoveryFor = (userId:string,book:Awaited<ReturnType<typeof getDreamBook>>,scope:string) =>
  discover(prisma,userId,book,scope);
