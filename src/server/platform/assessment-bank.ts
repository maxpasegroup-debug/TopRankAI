import { createHash } from "node:crypto";
import type { PaperPreparation,Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { writeDailyBatch } from "@/server/ai/daily-questions";
import { checkQuestionNovelty } from "@/server/ai/question-novelty";
import { getOfficialSyllabusExcerpt } from "./syllabus-sources";
import type { CheckItem } from "./learning-check";

// Shared reviewed items never carry a student ID, coaching notes or a learner's answers.
const kind="DIAGNOSTIC";
const hash=(s:string)=>createHash("sha256").update(s).digest("hex");
const stemId=(s:string)=>hash(s.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu," ").trim());
const batchSize=5;
export async function supplement(db:Prisma.TransactionClient,examId:string,day:string,focus:string,
  field:"subject"|"topic",items:CheckItem[],past:CheckItem[],target:number,enqueue:boolean){
  const scope=hash(JSON.stringify([examId,focus,field]));
  const batches=await db.paperPreparation.findMany({
    where:{examId,kind,part:scope},orderBy:[{day:"desc"},{batch:"asc"}],take:100,
    select:{items:true,state:true,day:true},
  });
  const seen=new Set([...items,...past].map(q=>stemId(q.stem)));
  for(const batch of batches){
    if(batch.state!=="ready" || !Array.isArray(batch.items)) continue;
    for(const q of batch.items as unknown as CheckItem[]){
      const key=stemId(q.stem);
      if(seen.has(key) || (focus && q[field]!==focus)) continue;
      items.push(q);seen.add(key);
    }
  }
  const missing=target-items.length;
  if(missing<=0) return "ready";
  if(batches.some(b=>b.state==="pending")) return "pending";
  if(!enqueue || batches.some(b=>b.day===day && b.state==="failed")) return "short";
  // A single pool per exam and day also bounds generation when several students start together.
  const count=Math.ceil(target/batchSize), from=batches.filter(b=>b.day===day).length;
  const jobs=Array.from({length:Math.min(Math.ceil(missing/batchSize),Math.max(0,count-from))},(_,i)=>({
    id:[kind,scope,day,from+i].join("/"),examId,day,kind,part:scope,section:0,slot:0,
    batch:from+i,quantity:batchSize,detail:JSON.stringify({focus,field}),
  }));
  if(!jobs.length) return "short";
  await db.paperPreparation.createMany({data:jobs,skipDuplicates:true});
  return "pending";
}

export async function prepareDiagnosticBatch(job:PaperPreparation,lease:string){
  const {field,focus}=JSON.parse(job.detail!) as {field:string;focus:string};
  const exam=await prisma.exam.findFirstOrThrow({where:{id:job.examId,status:"PUBLISHED",active:true},select:{code:true,name:true}});
  const topics=await prisma.syllabusTopic.findMany({where:{active:true,...(focus && field==="topic"?{title:focus}:{}),
    chapter:{active:true,unit:{active:true,examId:job.examId,subject:{active:true,status:"PUBLISHED",...(focus && field==="subject"?{name:focus}:{})}}}},
    select:{title:true,description:true,chapter:{select:{title:true,unit:{select:{subject:{select:{id:true,name:true}}}}}}},orderBy:{id:"asc"}});
  const subjects=await prisma.examSubject.findMany({where:{examId:job.examId,active:true,status:"PUBLISHED",subject:{active:true,status:"PUBLISHED"}},
    select:{subject:{select:{id:true,name:true}}},orderBy:{subjectId:"asc"}});
  const choices=topics.map(t=>({subject:t.chapter.unit.subject,chapter:t.chapter.title,title:t.title,description:t.description}));
  if(!choices.length) for(const {subject} of subjects){
    if(focus && field==="subject" && subject.name!==focus) continue;
    choices.push({subject,title:focus||subject.name,chapter:subject.name,description:null});
  }
  let selected;
  const start=parseInt(hash(job.day+job.batch+job.failures).slice(0,8),16);
  for(let i=0;i<Math.min(choices.length,25);i++){
    const c=choices[(start+i)%choices.length];
    const source=await getOfficialSyllabusExcerpt(job.examId,c.subject.id,c.title,c.description,c.chapter,c.subject.name,exam.code);
    if(source){selected={...c,source};break;}
  }
  if(!selected) throw Error("Verified syllabus passage unavailable");
  const {subject,chapter,title,source}=selected;
  const batches=await prisma.paperPreparation.findMany({where:{kind,examId:job.examId,state:"ready"},orderBy:{day:"desc"},take:12,select:{items:true}});
  const recent=batches.flatMap(b=>Array.isArray(b.items)?(b.items as unknown as CheckItem[]).map(q=>q.stem):[]);
  const drafts=await writeDailyBatch({examId:job.examId,exam:exam.name,section:subject.name,topic:title,kind:"SINGLE_CHOICE",
    count:job.quantity,syllabus:source.text.slice(0,5000),references:source.sources.map(s=>s.url),previous:[],
    recent:recent.slice(0,20).map(s=>s.slice(0,300)),textOnly:true,questionFocus:"Diagnostic. Vary difficulty and test different concepts. Text only, diagram=null."});
  const reviewed=await checkQuestionNovelty(drafts.filter(q=>!q.image && !q.diagram),recent,job.examId);
  const items=reviewed.map(q=>({id:"diagnostic-"+stemId(q.text),stem:q.text,options:q.options,key:q.choices[0],
    difficulty:q.difficulty,explanation:q.explanation,subject:subject.name,topic:title,chapter}));
  if(!items.length) throw Error("No questions approved");
  await prisma.paperPreparation.updateMany({where:{id:job.id,lease},data:{items,written:items.length,state:"ready",lease:null,detail:null}});
}
