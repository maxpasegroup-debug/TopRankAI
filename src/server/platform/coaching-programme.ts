import {createHash} from "node:crypto";
import type {Prisma} from "@/generated/prisma/client";
import {calendarDay,shiftDay} from "@/shared/study-calendar";
import {difficulty,phaseFor,priorities,trainingBlocks,type Weakness} from "@/shared/coaching-cycle";
import {approvedInventory} from "@/server/question/authoring";
import {eligibleQuestionFilter,itemsOf,selectedCategories,type CheckItem} from "./learning-check";
import {getDreamBook} from "./studio-dreams";
import {partForSlot} from "./candidate";
import {memberTier} from "./discovery";
import {runOf} from "@/shared/discovery";

type Db=Prisma.TransactionClient;
type Book=Awaited<ReturnType<typeof getDreamBook>>;
type Dream=Book["dreams"][number];
const ref={id:true,text:true,explanation:true,syllabusRef:true,subject:{select:{name:true}},topic:{select:{title:true}},difficulty:true} as const;
type Ref=Prisma.QuestionGetPayload<{select:typeof ref}>;
const normal=(s:string)=>s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
const concept=(subject:string,topic:string)=>JSON.stringify([normal(subject),normal(topic)]);
const topicOf=(q:Ref)=>q.topic?.title||q.syllabusRef||"";

export async function studyEvidence(db:Db,userId:string,dream:Dream,day:string){
  const examId=dream.exam.id;
  const [papers,practice,assessments,history,preference,queue,missed]=await Promise.all([
    db.examAttempt.findMany({where:{userId,examId,status:"SUBMITTED",submittedAt:{not:null}},orderBy:{submittedAt:"desc"},take:20,
      select:{submittedAt:true,correctCount:true,incorrectCount:true,unansweredCount:true,timeTakenSeconds:true,negativeMarks:true,
        answers:{where:{status:{in:["INCORRECT","UNANSWERED"]}},select:{question:{select:ref},status:true}}}}),
    db.practiceAttempt.findMany({where:{userId,examId},orderBy:{submittedAt:"desc"},take:60,select:{question:{select:ref},submittedAt:true,correct:true}}),
    db.learningCheck.findMany({where:{userId,scope:dream.code,submittedAt:{not:null},kind:{not:"PAPER_REVIEW"}},orderBy:{submittedAt:"desc"},take:20,
      select:{items:true,answers:true,submittedAt:true,discovery:true,kind:true}}),
    db.coachingDrill.findMany({where:{userId,examId},orderBy:{issuedAt:"desc"}}),
    db.coachingPreference.findUnique({where:{userId_examId:{userId,examId}}}),
    db.revisionQueue.count({where:{userId,examId,status:"PENDING",dueDate:{lte:new Date(day)}}}),
    db.dailyExam.count({where:{userId,examId,status:{in:["MISSED","EXPIRED"]},scheduledDate:{gte:new Date(shiftDay(day,-7)),lt:new Date(day)}}}),
  ]);
  const errors:Weakness[]=[];
  function add(q:Ref,date:Date,skipped:boolean){
    const topic=topicOf(q);
    if(!topic||normal(topic)===normal(q.subject.name)||!q.explanation)return;
    errors.push({key:concept(q.subject.name,topic),topic,subject:q.subject.name,at:+date,sourceId:q.id,skipped,stem:q.text,explanation:q.explanation});
  }
  for(const paper of papers)for(const a of paper.answers)add(a.question,paper.submittedAt!,a.status==="UNANSWERED");
  for(const a of practice)if(!a.correct)add(a.question,a.submittedAt,false);
  for(const check of assessments){
    const answers=check.answers;
    if(!Array.isArray(answers))continue;
    itemsOf(check).forEach((item,i)=>{
      if(answers[i]===item.key || !item.topic || !item.subject || !item.explanation || !item.stem || !item.id || normal(item.topic)===normal(item.subject))return;
      errors.push({key:concept(item.subject,item.topic),subject:item.subject,topic:item.topic,sourceId:item.id,at:+check.submittedAt!,skipped:false,stem:item.stem,explanation:item.explanation});
    });
  }
  // Keep open reviews when the originating mistake leaves the recent activity window.
  const seenSources=new Set(errors.map(m=>m.sourceId));
  const outstanding=new Map<string,Date>();
  for(const h of history)if(!seenSources.has(h.sourceId))outstanding.set(h.sourceId,h.issuedAt);
  if(outstanding.size){
    const rows=await db.question.findMany({where:{id:{in:[...outstanding.keys()]},active:true,status:"PUBLISHED",
      exams:{some:{examId,active:true,status:"PUBLISHED",category:selectedCategories(dream.target)}}},select:ref});
    for(const q of rows)add(q,outstanding.get(q.id)!,false);
  }
  const topics=priorities(errors,history,day);
  const diagnosed=assessments.some(check=>!runOf(check)?.sample && check.kind==="BASELINE");
  const stage=difficulty(dream.level,history.flatMap(h=>h.correct===null?[]:[h.correct]));
  const tried=papers.reduce((sum,p)=>sum+p.correctCount+p.incorrectCount,0);
  const correct=papers.reduce((sum,p)=>sum+p.correctCount,0);
  return {topics,preference,history,diagnosed,stage,queue,missed,accuracy:tried?Math.round(100*correct/tried):null,
    timing:tried?Math.round(papers.reduce((s,p)=>s+p.timeTakenSeconds,0)/tried):null,
    unanswered:papers.reduce((s,p)=>s+p.unansweredCount,0),loss:papers.reduce((s,p)=>s+Number(p.negativeMarks),0),
    papers:papers.length};
}

export function programme(day:string,dream:Dream,profile:Awaited<ReturnType<typeof studyEvidence>>,share:number){
  const {topics,preference,diagnosed}=profile;
  const days=dream.date?Math.round((Date.parse(dream.date)-Date.parse(day))/86400000):null;
  const [,phase,advice]=phaseFor(days);
  const current=topics.find(t=>t.ready);
  const part=dream.target?partForSlot(dream.target,new Date(day),0):null;
  const verified=part?.verified?part:null;
  const paused=!!preference?.resumeDay && preference.resumeDay>day;
  const minutes=Math.min(share,preference?.minutes??(dream.target?.dailyMinutes||share));
  const blocks=minutes<1||paused||dream.waitingForResult||dream.target?.needsPaperChoice||days!==null&&days<0?[]:
    trainingBlocks(minutes,days,!!current,diagnosed,verified?.durationMinutes??0,current?.topic);
  return {days,phase,advice,paused,minutes,blocks,verified,current};
}

export async function getPlan(db:Db,userId:string,book:Book){
  const tier=await memberTier(db,userId),dream=book.active;
  if(tier==="free"||!dream||!dream.target)return null;
  const day=calendarDay(new Date(),book.timezone);
  const [profile,account,rules,preferences]=await Promise.all([
    studyEvidence(db,userId,dream,day),
    db.user.findUniqueOrThrow({where:{id:userId},select:{dailyStudyMinutes:true}}),
    db.coachingRule.findUniqueOrThrow({where:{id:"current"}}),
    db.coachingPreference.findMany({where:{userId,examId:{in:book.dreams.filter(d=>d.target&&!d.waitingForResult).map(d=>d.exam.id)}}}),
  ]);
  const saved=preferences.filter(x=>x.examId!==dream.exam.id && (!x.resumeDay || x.resumeDay<=day)).reduce((s,p)=>s+p.minutes,0);
  const freeSlots=book.dreams.filter(d=>d.target&&!d.waitingForResult&&!preferences.some(p=>p.examId===d.exam.id)).length;
  const share=Math.max(0,Math.floor((account.dailyStudyMinutes-saved)/Math.max(1,freeSlots)));
  const plan=programme(day,dream,profile,profile.preference?Math.max(0,account.dailyStudyMinutes-saved):share);
  return {tier,dream,day,profile,rules,plan,remaining:Math.max(0,account.dailyStudyMinutes-saved)};
}

export type Plan=NonNullable<Awaited<ReturnType<typeof getPlan>>>;
export const itemHash=(item:CheckItem)=>createHash("sha256").update(JSON.stringify(item)).digest("hex");

// Do not release a key or accept a stale question. Match the same exam, selected
// paper, subject and named topic. Unlabelled material cannot establish transfer.
export async function freshItem(db:Db,userId:string,state:Plan,focus:Weakness,questionId?:string){
  const {dream}=state,examId=dream.exam.id;
  const [checks,drills,assigned,seen]=await Promise.all([
    db.learningCheck.findMany({where:{userId},select:{items:true}}),
    db.coachingDrill.findMany({where:{userId,...(questionId?{questionId:{not:questionId}}:{})},select:{questionId:true}}),
    db.dailyExam.findMany({where:{userId},select:{questionIds:true}}),
    db.question.findMany({where:{OR:[{userAnswers:{some:{attempt:{userId}}}},{attempts:{some:{userId}}}]},select:{text:true}}),
  ]);
  const past=checks.flatMap(c=>Array.isArray(c.items)?itemsOf(c):[]);
  const excluded=[focus.sourceId,...past.map(i=>i.id).filter(Boolean),...drills.map(d=>d.questionId),...assigned.flatMap(d=>d.questionIds)];
  const old=await db.question.findMany({where:{id:{in:excluded}},select:{text:true}});
  const stems=new Set([...old,...seen].map(q=>normal(q.text)));
  for(const q of past)if(q.stem)stems.add(normal(q.stem));
  const items=await db.question.findMany({where:{...eligibleQuestionFilter(),id:{notIn:excluded,equals:questionId},
    exams:{some:{examId,active:true,status:"PUBLISHED",category:selectedCategories(dream.target)}},
    subject:{active:true,status:"PUBLISHED",name:focus.subject},
    OR:[{topic:{title:focus.topic}},{topicId:null,syllabusRef:focus.topic}]},
    select:{...ref,options:{where:{active:true},orderBy:{order:"asc"},select:{text:true,isCorrect:true}}},orderBy:{id:"asc"},take:100});
  const approved=await approvedInventory(db,items.map(q=>q.id));
  const wanted=state.profile.stage==="BEGINNER"?"EASY":state.profile.stage==="INTERMEDIATE"?"MEDIUM":"HARD";
  for(const q of items.sort((a,b)=>Number(b.difficulty===wanted)-Number(a.difficulty===wanted))){
    if(!approved.has(q.id)||stems.has(normal(q.text))||!q.explanation?.trim()||q.options.length<2||
      !q.text.trim()||q.options.some(o=>!o.text.trim())||new Set(q.options.map(o=>normal(o.text))).size!==q.options.length||
      q.options.filter(o=>o.isCorrect).length!==1)continue;
    return {id:q.id,subject:q.subject.name,topic:topicOf(q),stem:q.text,difficulty:q.difficulty,
      options:q.options.map(o=>o.text),key:q.options.findIndex(o=>o.isCorrect),explanation:q.explanation};
  }
  return null;
}
