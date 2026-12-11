import { createHash, randomUUID } from "node:crypto";
import { prisma } from "@/server/db";
import { logger } from "@/server/logger";
import type { PaperPreparation, Prisma } from "@/generated/prisma/client";
import { refreshExamSources } from "./official-monitor";
import { writeDailyBatch } from "@/server/ai/daily-questions";
import { getCandidateExams, partForSlot } from "./candidate";
import { restoreDirectoryTargets } from "./directory-training";
import { getPaperSchedule } from "./paper-schedule";
import { sittingKey, preparationWindow } from "./scheduled-sitting";
import { getSyllabusDocuments, getOfficialSyllabusExcerpt } from "./syllabus-sources";
import { localDateKey, todayDate, addDays } from "./utils";
import { findExamPart, readExamPattern } from "./patterns";
import { sundayWindow } from "@/shared/sunday-exam";
import type { MarkedWeeklyQuestion } from "@/shared/sunday-exam";

const batchSize = 6;
const minutes = (n:number) => new Date(Date.now()+n*60000);
const digest = (value:string) => createHash("sha256").update(value).digest("hex");
type Job = Prisma.PaperPreparationCreateManyInput;

export async function schedulePapers() {
  const now = new Date(), today = todayDate();
  if (Date.now() >= nextCatalogueCheck) {
    await restoreDirectoryTargets();
    nextCatalogueCheck=Date.now()+60000;
  }
  const users = await prisma.candidateExamTarget.findMany({distinct:["userId"],where:{active:true,user:{status:"ACTIVE",studentProfile:{trainingSetupCompletedAt:{not:null}},subscription:{status:"ACTIVE",endsAt:{gt:now}}}},select:{userId:true}});
  const adminJobs:Job[]=[];
  for (const {userId} of users) {
    for (const exam of await getCandidateExams(userId)) {
      if (!exam.monthlyUntil || exam.monthlyUntil <= now) continue;
      const todayKey=localDateKey(now);
      adminJobs.push({id:[todayKey,exam.examId,"official",0,0,"SOURCES",0].join("/"),day:todayKey,examId:exam.examId,part:"official",section:0,slot:0,kind:"SOURCES",batch:0,quantity:1});
      const dates=localDateKey(new Date(+now+300000))!==todayKey ? [today,addDays(today,1)] : [today];
      for(const date of dates) {
        const day=date.toISOString().slice(0,10);
        const schedule=await getPaperSchedule(userId,exam,date);
        for(const sitting of schedule) {
          if(sitting.hasPaper || sitting.status!=="SCHEDULED" || !preparationWindow(sitting.startsAt,now) || (sitting.slot>0 && schedule[sitting.slot-1].status!=="SUBMITTED")) continue;
          const part=partForSlot(exam,date,sitting.slot);
          if(!part) continue;
          const key=sittingKey(exam.targetId,day,sitting.slot,sitting.startsAt,exam.level,part.code);
          const jobs:Job[]=[];
          part.sections.forEach((section,index)=>{
            if(!section.subjectCode || /subjective|drawing|sketch/i.test(section.note ?? "") || !section.questionCount || (section.marksPerQuestion===0 && !section.mcqCount && !section.numericalCount)) return;
            const numeric=Math.min(section.questionCount,section.numericalCount ?? 0);
            for(const [kind,count] of [["NUMERICAL",numeric],["SINGLE_CHOICE",Math.min(section.mcqCount ?? section.questionCount-numeric,section.questionCount-numeric)]] as const) {
              for(let offset=0;offset<count;offset+=batchSize) jobs.push({id:[key,index,kind,offset].join("/"),sittingKey:key,targetId:exam.targetId,level:exam.level,opensAt:sitting.startsAt,day,examId:exam.examId,part:part.code,section:index,slot:sitting.slot,kind,batch:offset/batchSize,quantity:Math.min(batchSize,count-offset)});
            }
          });
          if(!jobs.length) continue;
          await prisma.$transaction(async tx=>{
            const inserted=await tx.paperPreparation.createMany({data:jobs,skipDuplicates:true});
            if(!inserted.count) {
              const resumed=await tx.paperPreparation.updateMany({where:{sittingKey:key,state:"superseded"},data:{state:"pending",availableAt:now,failures:0,detail:null}});
              if(!resumed.count) return;
            }
            await tx.notification.createMany({skipDuplicates:true,data:[{id:"paper-preparing-"+key,userId,type:"DAILY_EXAM",title:"Your paper is scheduled in "+Math.max(1,Math.ceil((+sitting.startsAt-+now)/60000))+" min",body:(exam.shortName || exam.name)+" · Your paper is scheduled for "+sitting.startsAt.toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit",timeZone:"Asia/Kolkata"})+" IST. EVA is generating your questions and Claude will check them before you start.",href:"/app/training/open?exam="+encodeURIComponent(exam.code)}]});
          });
        }
      }
    }
  }
  const day=sundayWindow().latest;
  if (localDateKey(now)===day) {
    const weekly=await prisma.weeklyRankPaper.findUnique({where:{day},select:{questions:true}});
    if(!Array.isArray(weekly?.questions) || weekly.questions.length!==50) for(let offset=0;offset<50;offset+=batchSize) adminJobs.push({id:[day,"ranking","general",0,0,"RANKING",offset].join("/"),day,examId:"ranking",part:"general",section:0,slot:0,kind:"RANKING",batch:offset/batchSize,quantity:Math.min(batchSize,50-offset)});
  }
  if(adminJobs.length) await prisma.paperPreparation.createMany({data:adminJobs,skipDuplicates:true});
}
let nextCatalogueCheck=0;

const rankingTopics = ["logical deduction","quantitative reasoning","English comprehension","data interpretation","number reasoning","verbal reasoning","probability and ratios","logical sequencing","critical reading"];
async function prepareBatch(job: PaperPreparation, lease: string) {
  if (job.kind==="SOURCES") {
    await refreshExamSources(job.examId);
    await prisma.paperPreparation.updateMany({where:{id:job.id,lease},data:{state:"ready",lease:null,written:1,detail:null}});
    return;
  }
  if(job.targetId) {
    const target=await prisma.candidateExamTarget.findUnique({where:{id:job.targetId},select:{active:true,userId:true}});
    const exam=target?.active ? (await getCandidateExams(target.userId)).find(e=>e.targetId===job.targetId) : null;
    const day=new Date(job.day+"T00:00:00Z");
    const schedule=exam && exam.monthlyUntil && exam.monthlyUntil>new Date() ? await getPaperSchedule(target!.userId,exam,day) : [];
    const slot=schedule[job.slot],part=exam && partForSlot(exam,day,job.slot);
    if(!exam || !slot || !part || slot.status!=="SCHEDULED" || sittingKey(exam.targetId,job.day,job.slot,slot.startsAt,exam.level,part.code)!==job.sittingKey) {
      await prisma.paperPreparation.updateMany({where:{id:job.id,lease},data:{state:"superseded",lease:null}});
      return;
    }
  }
  const count = job.quantity-job.written;
  const ranking = job.kind==="RANKING";
  const exam = ranking ? null : await prisma.exam.findUniqueOrThrow({where:{id:job.examId},select:{id:true,code:true,name:true,configuration:{select:{sections:true}}}});
  const section = exam ? findExamPart(readExamPattern(exam.configuration?.sections),job.part)?.sections[job.section] : null;
  const subject = section?.subjectCode ? await prisma.subject.findUnique({where:{code:section.subjectCode}}) : null;
  let topic = rankingTopics[job.batch % rankingTopics.length], topicId:string|null=null;
  let scope = "General reasoning and aptitude. Use timeless, self-contained facts; use only material included in the stem. All numerical data must be supplied.", references:string[]=[],previous:string[]=[];
  if (!ranking) {
    if (!exam || !subject || !section) throw new Error("Exam section has no mapped subject");
    const topics = await prisma.syllabusTopic.findMany({where:{active:true,chapter:{active:true,unit:{active:true,examId:exam.id,subjectId:subject.id}}},select:{id:true,title:true,description:true,chapter:{select:{title:true}}},orderBy:{id:"asc"}});
    let excerpt = null;
    const start = parseInt(digest(job.id + "/" + job.written).slice(0,8),16);
    for(let n=0;n<topics.length && n<32;n++) {
      const candidate=topics[(start+n)%topics.length];
      excerpt=await getOfficialSyllabusExcerpt(exam.id,subject.id,candidate.title,candidate.description,candidate.chapter.title,subject.name,exam.code);
      if(excerpt) { topic=candidate.title; topicId=candidate.id; break; }
    }
    if (!excerpt && job.part==="DAILY_PRACTICE") {
      const docs=await getSyllabusDocuments(exam.id,null,exam.code);
      const doc=docs.find(d=>d.content.length>400 && /syllab|curricul/i.test(d.label));
      if(doc) {
        const paragraphs=doc.content.split(/\n\s*\n|(?<=\.)\s+(?=[A-Z])/).map(p=>p.trim()).filter(p=>p.length>75);
        const start=paragraphs.length ? parseInt(digest(job.id).slice(0,8),16)%paragraphs.length : 0;
        const passage=paragraphs.length ? paragraphs.slice(start,start+5).join("\n") : doc.content;
        excerpt={text:passage.slice(0,5000),sources:[{label:doc.label,url:doc.url}]}; topic=doc.label;
      }
    }
    if (!excerpt && section.name && job.part!=="DAILY_PRACTICE") {
      const documents=await getSyllabusDocuments(exam.id,subject.id,exam.code);
      const terms=[section.name,subject.name].map(label=>label.toLowerCase().trim()).filter(label=>label.length>=4);
      for(const doc of documents) {
        const content=doc.content.replace(/[ \t]+/g," "), lower=content.toLowerCase();
        const term=terms.find(term=>lower.includes(term));
        if(!term) continue;
        const offset=lower.indexOf(term);
        topic=section.name;
        const text=content.slice(Math.max(0,offset-160),offset+1200);
        excerpt={text:"The authority identifies this section: "+text+"\nWrite practice only on the named section. The source defines the scope; do not attribute a more detailed syllabus to the authority.",sources:[{url:doc.url,label:doc.label}]};
        break;
      }
    }
    if (!excerpt) throw new Error("Verified syllabus passage unavailable for this section");
    scope=excerpt.text.slice(0,5000); references=excerpt.sources.map(s=>s.url);
    const past = await prisma.question.findMany({where:{subjectId:subject.id,sourceType:"PREVIOUS_YEAR",reviewStatus:"REVIEWED",active:true,exams:{some:{examId:exam.id}}},orderBy:[{sourceYear:{sort:"desc",nulls:"last"}},{id:"asc"}],take:4,select:{text:true,source:true,sourceYear:true}});
    previous=past.map(q=>[q.sourceYear,q.text.slice(0,600)].filter(Boolean).join(" "));
    const docs=await prisma.syllabusSource.findMany({where:{examId:exam.id,kind:"PYQ",status:"IMPORTED",content:{not:null}},orderBy:{fetchedAt:"desc"},take:3,select:{content:true,url:true}});
    for(const doc of docs) {
      const raw=doc.content ?? "", at=raw.toLowerCase().indexOf(topic.toLowerCase());
      if(at>=0) { previous.push(raw.slice(Math.max(0,at-180),at+850)); references.push(doc.url); }
    }
  }
  const recent=ranking ? (await prisma.paperPreparation.findMany({where:{day:job.day,kind:"RANKING",written:{gt:0}},select:{items:true}})).flatMap(r=>Array.isArray(r.items)?(r.items as unknown as MarkedWeeklyQuestion[]).map(q=>q.text):[]) :
    (await prisma.question.findMany({where:{subjectId:subject!.id,topicId},orderBy:{createdAt:"desc"},take:12,select:{text:true}})).map(q=>q.text);
  const questions=await writeDailyBatch({level:job.level ?? undefined,examId:job.examId,exam:exam?.name ?? "Platform Ranking Test",section:section?.name ?? "General aptitude",topic,
    count,kind:ranking?"SINGLE_CHOICE":job.kind,syllabus:scope,references,previous,recent:recent.slice(-24).map(s=>s.slice(0,240))});
  await prisma.$transaction(async tx=>{
    const locked=await tx.$queryRaw<{id:string}[]>`SELECT id FROM "PaperPreparation" WHERE id=${job.id} AND lease=${lease} FOR UPDATE`;
    if(!locked.length) return;
    let added=0;
    const items=Array.isArray(job.items)?job.items as unknown as MarkedWeeklyQuestion[]:[];
    for(const q of questions.slice(0,count)) {
      const checksum=digest(q.text.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu," ").trim());
      if(ranking) {
        if(q.image || items.some(x=>x.id===checksum) || recent.includes(q.text)) continue;
        items.push({id:checksum,text:q.text,choices:q.options.map((text,i)=>({id:String(i),text})),correctId:String(q.choices[0])}); added++; continue;
      }
      const id=randomUUID(), marks=section!.marksPerQuestion||1, negativeMarks=section!.negativeMarks;
      const inserted=await tx.question.createMany({data:[{id,code:"EVA-"+checksum.slice(0,24),checksum,text:q.text,subjectId:subject!.id,topicId,type:job.kind==="NUMERICAL"?"NUMERICAL":"SINGLE_CHOICE",
        numericalAnswer:q.numeric,difficulty:q.difficulty,status:"PUBLISHED",active:true,sourceType:"AI_GENERATED",source:references.join(" "),syllabusRef:topic,
        explanation:q.explanation,reviewStatus:"REVIEWED",approvedAt:new Date(),marks,negativeMarks,figureAlt:q.image?q.diagram!.alt:null,
        tags:[...(job.sittingKey ? ["scheduled:"+job.sittingKey] : []),"eva-reviewed","day:"+job.day,"sitting:"+job.part+"/"+job.slot,"section:"+job.section]}],skipDuplicates:true});
      if(!inserted.count) continue;
      if(q.image) await tx.questionFigure.create({data:{questionId:id,png:new Uint8Array(Buffer.from(q.image,"base64"))}});
      if(q.options.length) await tx.questionOption.createMany({data:q.options.map((text,i)=>({questionId:id,code:String.fromCharCode(65+i),text,order:i,isCorrect:q.choices.includes(i)}))});
      await tx.questionExam.create({data:{questionId:id,examId:job.examId,status:"PUBLISHED",active:true,marks,negativeMarks,category:section!.name}});
      added++;
    }
    if(!added) throw new Error("No unique approved questions");
    const written=job.written+added;
    await tx.paperPreparation.update({where:{id:job.id},data:{written,state:written>=job.quantity?"ready":"pending",lease:null,availableAt:new Date(),failures:0,detail:null,...(ranking?{items}: {})}});
  });
}

let pendingSchedule=false, workers=0;
async function claimWork(limit:number) {
  const now=new Date(),day=localDateKey(now),lease=randomUUID(),until=minutes(8);
  const rows=await prisma.$queryRaw<PaperPreparation[]>`
    UPDATE "PaperPreparation" SET lease=${lease},"availableAt"=${until}
    WHERE id IN (SELECT id FROM "PaperPreparation" WHERE state='pending' AND "availableAt"<=${now}
      AND (("sittingKey" IS NOT NULL AND day>=${day} AND "opensAt"<=${new Date(+now+300000)}) OR (kind IN ('RANKING','SOURCES') AND day=${day}))
      ORDER BY "opensAt" ASC NULLS LAST,batch,section,id FOR UPDATE SKIP LOCKED LIMIT ${limit}) RETURNING *`;
  return rows;
}

async function finishClaim(job:PaperPreparation) {
  const lease=job.lease;
  if(!lease) return;
  try { await prepareBatch(job,lease); }
  catch(error) {
    const failures=job.failures+1;
    const detail=error instanceof Error && /^(Exam section|Verified syllabus|Question author:|Answer reviewer:|No questions|No unique|Figure provider HTTP)/.test(error.message) ? error.message : "Provider or storage temporarily unavailable";
    await prisma.paperPreparation.updateMany({where:{id:job.id,lease},data:{lease:null,failures,detail,state:failures>=6?"failed":"pending",availableAt:new Date(Date.now()+Math.min(300,10*2**(failures-1))*1000)}});
    logger.warn({job:job.id,detail,failures},"Scheduled exam preparation deferred");
  }
}
export function startPaperPreparation() {
  async function schedule() {
    if(pendingSchedule) return;
    pendingSchedule=true;
    try { await schedulePapers(); } catch { logger.warn("Unable to check exam schedules"); } finally { pendingSchedule=false; }
  }
  let claiming=false;
  async function work() {
    if(claiming || workers>=8) return;
    claiming=true;
    try {
      const rows=await claimWork(8-workers);
      for(const job of rows) {
        workers++;
        void finishClaim(job).catch(()=>logger.warn("Unable to finish scheduled exam work")).finally(()=>{workers--;});
      }
    } catch { logger.warn("Unable to claim scheduled exam work"); }
    finally { claiming=false; }
  }
  void schedule(); setInterval(()=>void schedule(),10000).unref(); setInterval(work,4000).unref();
}
