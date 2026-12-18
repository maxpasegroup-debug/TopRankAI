import {repeated, unresolved, type Gap} from "./review-gaps";
import { prisma } from "@/server/db";
import { apexReview } from "@/server/platform/apex";
import { changeInAccuracy, type Evidence, type Signal, type reviewWindow } from "./eva-review";

export const studentsOnly = {role:{in:["STUDENT","CANDIDATE"] as ("STUDENT"|"CANDIDATE")[]},status:"ACTIVE"} as const;
type Window = ReturnType<typeof reviewWindow>;
const batchSize = 100;

function readBatch({previous,from,end,firstDate,date,cutoff,day}:Window,lastId:string) {
  const week={gte:from,lt:end}, dates={gte:firstDate,lt:date};
  return prisma.user.findMany({
    where:{...studentsOnly,id:{gt:lastId},createdAt:{lt:end}},orderBy:{id:"asc"},take:batchSize,
    select:{
      id:true,
      examAttempts:{where:{startedAt:{gte:cutoff},submittedAt:{gte:previous,lt:end},status:"SUBMITTED"},orderBy:{submittedAt:"desc"},
        select:{examId:true,submittedAt:true,correctCount:true,incorrectCount:true,unansweredCount:true,
          topicBreakdown:true,timeTakenSeconds:true}},
      candidateExamTargets:{where:{active:true,updatedAt:{gte:cutoff},exam:{active:true}},
        select:{examId:true,targetExamDate:true,exam:{select:{name:true,shortName:true}}}},
      practiceAttempts:{where:{submittedAt:{gte:previous,lt:end}},select:{examId:true,correct:true,submittedAt:true}},
      dailyGoals:{where:{createdAt:{gte:cutoff},goalDate:dates},select:{completedAt:true}},
      learningChecks:{where:{startedAt:{gte:cutoff},kind:{not:"PAPER_REVIEW"},OR:[{startedAt:week},{submittedAt:week},{reviewedAt:week}]},
        select:{startedAt:true,submittedAt:true,reviewedAt:true,result:true,scope:true}},
      aiUsageLogs:{where:{createdAt:week},select:{operation:true,success:true,createdAt:true}},
      brainRetries:{where:{startedAt:week},select:{game:true,startedAt:true,finishedAt:true}},
      coachingDrills:{where:{issuedAt:{gte:cutoff},submittedAt:week},select:{examId:true,concept:true,submittedAt:true,stage:true,correct:true}},
      evaReviews:{where:{day:{lt:day},focus:{not:null}},select:{focus:true}},
      _count:{select:{
        dailyExams:{where:{createdAt:{gte:cutoff},scheduledDate:dates,status:{in:["MISSED","EXPIRED"]}}},
        revisionQueue:{where:{createdAt:{gte:cutoff},status:"PENDING",dueDate:{lt:date}}},
        studySessions:{where:{startedAt:week}},
        lessonProgress:{where:{completedAt:week}},
        topicProgress:{where:{lastStudiedAt:week}},
        brainSessions:{where:{startedAt:week}},
        brainGames:{where:{solvedAt:week}},
        brainRetries:{where:{startedAt:week}},
        audioSessions:{where:{lastPlayedAt:week}},
        helpRequests:{where:{createdAt:week}},
        aiUsageLogs:{where:{createdAt:week,success:false}},
      }},
    },
  });
}
type Student=Awaited<ReturnType<typeof readBatch>>[number];

export function evidenceFor(student:Student, window:Window): Evidence {
  const {examAttempts,practiceAttempts,candidateExamTargets,dailyGoals,learningChecks,_count:n}=student;
  const {from,end,date,yesterday}=window;
  const papers=examAttempts.filter(a=>a.submittedAt && a.submittedAt>=from);
  const previousPapers=examAttempts.filter(a=>a.submittedAt && a.submittedAt<from);
  const practice=practiceAttempts.filter(a=>a.submittedAt>=from);
  function score(rows:typeof papers, attempts:typeof practice) {
    const correct=rows.reduce((sum,p)=>sum+p.correctCount,0)+attempts.filter(a=>a.correct).length;
    return {correct,attempted:rows.reduce((sum,p)=>sum+p.correctCount+p.incorrectCount,0)+attempts.length};
  }
  const current=score(papers,practice);
  const previous=score(previousPapers,practiceAttempts.filter(a=>a.submittedAt<from));
  const exams=candidateExamTargets.map(t=>{
    const submitted=papers.filter(p=>p.examId===t.examId);
    return {name:t.exam.shortName || t.exam.name, papers:submitted.length,
      days:t.targetExamDate && t.targetExamDate>=date ? Math.round((+t.targetExamDate-+date)/86400000) : null,
      score:score(submitted,practice.filter(p=>p.examId===t.examId))};
  });
  const checks=learningChecks.filter(c=>c.submittedAt && c.submittedAt>=from && c.submittedAt<end);
  const assessments={correct:0,attempted:0};
  for(const {result} of checks) {
    if(!result || typeof result!=="object" || Array.isArray(result)) continue;
    const {correct,total}=result;
    if(typeof correct==="number" && typeof total==="number" && Number.isSafeInteger(correct) &&
      Number.isSafeInteger(total) && correct>=0 && total>=correct){
      assessments.correct+=correct;
      assessments.attempted+=total;
    }
  }
  const done=dailyGoals.filter(g=>g.completedAt && g.completedAt<end).length;
  const drills=student.coachingDrills??[];
  const active=!!(drills.length || papers.length || practice.length || done || learningChecks.length || n.studySessions ||
    n.lessonProgress || n.topicProgress || n.brainSessions || n.brainGames || n.brainRetries || n.audioSessions);
  const tray=apexReview(papers).priorities[0];
  const topic=tray ? {title:tray.title,missed:tray.missed,papers:tray.papers} : null;
  const trend=changeInAccuracy({current,previous});
  const signals:Signal[]=[];
  const gaps:Gap[]=[];
  const consider=(key:Gap,hasEvidence:boolean)=>{
    if(hasEvidence && !window.retired.includes(key) && !student.evaReviews?.some(r=>r.focus===key))gaps.push(key);
  };
  consider("pacing",repeated(papers.filter(p=>p.unansweredCount>=5 && p.unansweredCount*3>=p.correctCount+p.incorrectCount).map(p=>({key:p.examId,at:p.submittedAt!}))));
  consider("recovery",unresolved(student.aiUsageLogs??[]));
  consider("replay",repeated((student.brainRetries??[]).filter(r=>!r.finishedAt).map(r=>({key:r.game,at:r.startedAt}))));
  consider("followup",repeated(drills.filter(d=>d.stage>0&&d.correct===false).map(d=>({key:d.examId+"/"+d.concept,at:d.submittedAt!}))));
  consider("review",repeated(checks.filter(c=>!c.reviewedAt && +end-+c.submittedAt!>=172800000).map(c=>({key:c.scope,at:c.submittedAt!}))));
  if(exams.some(e=>e.days!==null && e.days<=30 && e.papers===0)) signals.push("upcoming");
  if(topic && topic.papers>=2) signals.push("mistakes");
  if(current.attempted>=10 && current.correct*10<=current.attempted*6) signals.push("practice");
  if(papers.some(p=>{
    const total=p.correctCount+p.incorrectCount+p.unansweredCount;
    return total>=4 && p.unansweredCount*4>=total;
  })) signals.push("pacing");
  if(n.revisionQueue>=3) signals.push("revision");
  if(dailyGoals.length>=4 && done*2<dailyGoals.length) signals.push("planning");
  if(n.brainRetries>=2) signals.push("reasoning");
  if(checks.some(c=>!c.reviewedAt)) signals.push("review");
  if(learningChecks.some(c=>!c.submittedAt && c.startedAt<yesterday)) signals.push("assessment");
  if((previous.attempted || previousPapers.length) && !active) signals.push("return");
  if(n.helpRequests>=2) signals.push("guidance");
  if(n.aiUsageLogs>=2) signals.push("reliability");
  if(n.dailyExams>=2) signals.push("missed");
  if(trend) signals.push(trend>0?"progress":"decline");
  for(const g of gaps)if(!signals.includes(g))signals.push(g);
  if(!signals.length && active) signals.push("learning");
  return {current,previous,papers:papers.length,skipped:papers.reduce((s,p)=>s+p.unansweredCount,0),
    missed:n.dailyExams, assessments, checks:checks.length,due:n.revisionQueue,done,goals:dailyGoals.length,
    games:n.brainGames,retries:n.brainRetries,sessions:n.studySessions,active,topic,exams,signals,gaps};
}

export async function snapshotStudents(window:Window) {
  let lastId="";
  for(;;){
    const students=await readBatch(window,lastId);
    if(!students.length) break;
    await prisma.evaStudentReview.createMany({
      data:students.map(student=>{
        const evidence=evidenceFor(student,window);
        return {day:window.day,userId:student.id,evidence,status:evidence.gaps.length || evidence.current.attempted>=10 || evidence.checks || evidence.games>=2 || student.coachingDrills?.length ? "QUEUED":"NO_DATA"};
      }),skipDuplicates:true,
    });
    if(students.length<batchSize) break;
    lastId=students[students.length-1].id;
  }
}
