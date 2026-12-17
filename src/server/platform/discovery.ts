import type { Prisma, LearningCheck } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { balance } from "./training-wallet";
import { localDateKey } from "./utils";
import { getDreamBook } from "./studio-dreams";
import { GENERAL, resultOf, itemsOf, examCheckItems } from "./learning-check";
import { activities, defaultPolicy, type Policy, type Tier, type Activity, type Run, runOf, profileOf, plusDays, creditQuote } from "@/shared/discovery";
import { recommend, brainRound } from "./discovery-rules";

export const jsonValue=(data:unknown)=> JSON.parse(JSON.stringify(data)) as Prisma.InputJsonValue;
export async function policy(db:Prisma.TransactionClient) {
  return (await db.assessmentPolicy.findUnique({where:{id:"current"}}))?.rules as unknown as Policy ?? defaultPolicy;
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
  const [rules,tier,student,rows,other,config,papers,brain,subjects]=await Promise.all([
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
  ]);
  const completed=rows.filter(row=>row.submittedAt);
  const day=(time:Date)=>localDateKey(time,book.timezone);
  const today=day(new Date());
  const history=completed.map(row=>({activity:kindOf(row),day:day(row.submittedAt!),target:runOf(row)?.date,
    focus:resultOf(row)?.focus || resultOf(row)?.nextTopic,reviewed:row.reviewedAt?day(row.reviewedAt):undefined}));
  const attempted=papers.filter(p=>p.correctCount+p.incorrectCount>0).map(p=>({
    day:day(p.submittedAt!),accuracy:Math.round(100*p.correctCount/(p.correctCount+p.incorrectCount))
  }));
  const next=scope===GENERAL ? {activity:"brain" as const,title:activities.brain,reason:"Practise five short tasks and compare similar rounds.",
    day:history[0] ? plusDays(history[0].day,rules.days.brain) : today}
    : recommend({history,today,target:dream?.date,other:!!other,papers:attempted,rules});
  const active=rows.find(row=>!row.submittedAt);
  const price=creditQuote(rules,tier,next.activity);
  const profile=profileOf(student?.assessmentProfile);
  return {userId,scope,dream,startingPoint:book.startingPoint,history,next,tier,rules,profile,price,config,rows,completed,active,today,day,papers,brain,attempted,subjects};
}
export type Discovery = Awaited<ReturnType<typeof discover>>;

export async function prepare(db:Prisma.TransactionClient,state:Discovery) {
  const {userId,dream,next,rows,completed,config,tier,price,today}=state;
  const activity=next.activity;
  const base:Run={activity,tier,cost:price,version:1,seconds:60,times:[],target:5,adaptive:false,anchors:[]};
  if(!dream) {
    const prior=completed[0] && resultOf(completed[0]);
    const hard=!!prior && prior.correct>=4;
    const seed=Array.from(userId+today).reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))|0,1);
    return {items:brainRound(seed,hard),run:base};
  }
  const previous=completed.map(resultOf).filter(r=>!!r);
  const last=previous[0];
  const narrow=activity==="retention" || activity==="correction";
  const focus=narrow ? last?.focus || last?.nextTopic || previous.find(r=>r.focus)?.focus || last?.topics[0]?.name || "" : "";
  const target=activity==="weekly"?10:activity==="correction"?5:activity==="retention"?8:
    Math.min(50,Math.max(25,Math.round((config?.totalQuestions??100)/4)));
  const past=rows.flatMap(itemsOf);
  const field=last?.focusField==="subject" && last.focus===focus?"subject":"topic";
  let items=await examCheckItems(db,userId,dream.exam.id,past,focus,dream.level,field,target*3);
  // Preserve a small common block on broad reassessments, never on fresh corrective work.
  const baseline=completed.find(row=>row.kind==="BASELINE");
  let anchors=items.slice(0,Math.min(5,target));
  if(baseline && !narrow && activity!=="weekly") {
    const ids=runOf(baseline)?.anchors??[];
    const common=itemsOf(baseline).filter(item=>ids.includes(item.id));
    if(common.length && items.length) {
      const published=await examCheckItems(db,userId,dream.exam.id,[],"",dream.level,"topic",150);
      const valid=common.flatMap(old=>published.filter(q=>q.id===old.id && q.stem===old.stem && q.key===old.key && q.options.join("\n")===old.options.join("\n")));
      anchors=valid.slice(0,Math.min(5,items.length));
      items=[...anchors,...items];
    }
  }
  const seconds=config ? Math.round(config.durationMinutes*60/Math.max(1,config.totalQuestions)) : 60;
  const run:Run={...base,focus,date:dream.date,seconds:Math.max(10,seconds),target:Math.min(target,items.length),
    anchors:narrow?[]:anchors.map(q=>q.id),adaptive:activity!=="weekly" || tier==="pro"};
  // A short sample is always free. It cannot fill in a missing full baseline.
  if(items.length<target) run.cost=0;
  return {run,items};
}

export const discoveryFor = (userId:string,book:Awaited<ReturnType<typeof getDreamBook>>,scope:string) =>
  discover(prisma,userId,book,scope);
