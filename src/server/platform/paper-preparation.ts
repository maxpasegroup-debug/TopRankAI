import { createHash, randomUUID } from "node:crypto";
import { prisma } from "@/server/db";
import { logger } from "@/server/logger";
import type { PaperPreparation, Prisma } from "@/generated/prisma/client";
import { refreshExamSources } from "./official-monitor";
import { writeDailyBatch } from "@/server/ai/daily-questions";
import { getCandidateExams, partForSlot } from "./candidate";
import { getOfficialSyllabusExcerpt } from "./syllabus-sources";
import { localDateKey, todayDate, addDays } from "./utils";
import { findExamPart, readExamPattern } from "./patterns";
import { sundayWindow } from "@/shared/sunday-exam";
import type { MarkedWeeklyQuestion } from "@/shared/sunday-exam";

const batchSize = 6;
const minutes = (n:number) => new Date(Date.now()+n*60000);
const digest = (value:string) => createHash("sha256").update(value).digest("hex");
type Job = Prisma.PaperPreparationCreateManyInput;

export async function schedulePapers() {
  const today = todayDate();
  const users = await prisma.candidateExamTarget.findMany({distinct:["userId"],where:{active:true,user:{subscription:{status:"ACTIVE",endsAt:{gt:new Date()}}}},select:{userId:true}});
  const jobs = new Map<string,Job>();
  function enqueue(day:string,examId:string,part:string,section:number,slot:number,kind:string,count:number) {
    for (let offset=0;offset<count;offset+=batchSize) {
      const id = [day,examId,part,section,slot,kind,offset].join("/");
      jobs.set(id,{id,day,examId,part,section,slot,kind,batch:offset/batchSize,quantity:Math.min(batchSize,count-offset)});
    }
  }
  for (const {userId} of users) {
    for (const exam of await getCandidateExams(userId)) {
      if (!exam.monthlyUntil || exam.monthlyUntil <= new Date()) continue;
      enqueue(today.toISOString().slice(0,10),exam.examId,"official",0,0,"SOURCES",1);
      for (const date of [today,addDays(today,1)]) {
        const day = date.toISOString().slice(0,10);
        for (let slot=0;slot<exam.papersPerDay;slot++) {
          const part = partForSlot(exam,date,slot);
          part?.sections.forEach((section,index)=>{
            if (!section.subjectCode || /subjective|drawing|sketch/i.test(section.note ?? "") || !section.questionCount || (section.marksPerQuestion===0 && !section.mcqCount && !section.numericalCount)) return;
            const numeric = Math.min(section.numericalCount ?? 0,section.questionCount);
            enqueue(day,exam.examId,part.code,index,slot,"NUMERICAL",numeric);
            enqueue(day,exam.examId,part.code,index,slot,"SINGLE_CHOICE", Math.min(section.mcqCount ?? section.questionCount-numeric,section.questionCount-numeric));
          });
        }
      }
    }
  }
  for (const day of new Set([sundayWindow().latest,sundayWindow().next])) {
    const existing = await prisma.weeklyRankPaper.findUnique({where:{day},select:{questions:true}});
    if (!Array.isArray(existing?.questions) || existing.questions.length!==50) enqueue(day,"ranking","general",0,0,"RANKING",50);
  }
  if (jobs.size) await prisma.paperPreparation.createMany({data:[...jobs.values()],skipDuplicates:true});
}

const rankingTopics = ["logical deduction","quantitative reasoning","English comprehension","data interpretation","number reasoning","verbal reasoning","probability and ratios","logical sequencing","critical reading"];
async function prepareBatch(job: PaperPreparation, lease: string) {
  if (job.kind==="SOURCES") {
    await refreshExamSources(job.examId);
    await prisma.paperPreparation.updateMany({where:{id:job.id,lease},data:{state:"ready",lease:null,written:1,detail:null}});
    return;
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
  const questions=await writeDailyBatch({examId:job.examId,exam:exam?.name ?? "Platform Ranking Test",section:section?.name ?? "General aptitude",topic,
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
        tags:["eva-reviewed","day:"+job.day,"sitting:"+job.part+"/"+job.slot,"section:"+job.section]}],skipDuplicates:true});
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

let running=false, nextSchedule=0;
async function tick() {
  if(running) return;
  running=true;
  try {
    if(Date.now()>=nextSchedule) { await schedulePapers(); nextSchedule=+minutes(15); }
    const now=new Date(), day=localDateKey(now), week=sundayWindow();
    const lease=randomUUID(), until=minutes(12);
    const rows=await prisma.$queryRaw<PaperPreparation[]>`
      UPDATE "PaperPreparation" SET lease=${lease},"availableAt"=${until}
      WHERE id=(SELECT id FROM "PaperPreparation" WHERE state='pending' AND "availableAt"<=${now}
        AND (day>=${day} OR (kind='RANKING' AND day=${week.latest}))
        ORDER BY CASE WHEN day<=${day} THEN 0 ELSE 1 END,slot,batch,section,day,id FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`;
    const job=rows[0];
    if(job) try { await prepareBatch(job,lease); }
    catch(error) {
      const failures=job.failures+1;
      const detail = error instanceof Error && /^(Exam section|Verified syllabus|Question author:|Answer reviewer:|No questions|No unique|Figure provider HTTP)/.test(error.message) ? error.message : "Provider or storage temporarily unavailable";
      await prisma.paperPreparation.updateMany({where:{id:job.id,lease},data:{lease:null,failures,detail,state:failures>=4?"failed":"pending",availableAt:minutes(5*failures)}});
      logger.warn({job:job.id,detail,failures},"EVA paper preparation deferred");
    }
  } catch { logger.warn("Unable to run the EVA paper preparation worker"); }
  finally { running=false; }
}
export function startPaperPreparation() { setTimeout(()=>void tick(),5000).unref(); setInterval(()=>void tick(),5000).unref(); }
