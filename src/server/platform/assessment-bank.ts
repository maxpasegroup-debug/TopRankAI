import { inventoryOnly } from "@/server/ai/eva-policy";
import { createHash } from "node:crypto";
import type { PaperPreparation,Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { writeDailyBatch } from "@/server/ai/daily-questions";
import { checkQuestionNovelty } from "@/server/ai/question-novelty";
import { directoryDefaultParts, examPattern, supportsFullPaper } from "./patterns";
import { validPaperCodes } from "@/shared/paper-choices";
import { getOfficialSyllabusExcerpt } from "./syllabus-sources";
import type { CheckItem } from "./learning-check";

// Shared reviewed items never carry a student ID, coaching notes or a learner's answers.
const kind="DIAGNOSTIC";
const hash=(s:string)=>createHash("sha256").update(s).digest("hex");
const stemId=(s:string)=>hash(s.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu," ").trim());
const batchSize=5;
export async function supplement(db:Prisma.TransactionClient,examId:string,day:string,focus:string,
  field:"subject"|"topic",items:CheckItem[],past:CheckItem[],target:number,enqueue:boolean,partCodes:string[]=[]){
  // Only share generated sets across learners taking the same exam papers.
  const papers=[...new Set(partCodes)].sort();
  const scope=hash(JSON.stringify([examId,focus,field,...papers]));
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
  if(inventoryOnly()) return "limited";
  if(batches.some(b=>b.state==="pending")) return "pending";
  // Reserve one bounded retry for gaps caused by a failed or partially approved batch.
  // All learners share the same day/scope IDs, including retries.
  const count=2*Math.ceil(target/batchSize), from=batches.filter(b=>b.day===day).length;
  if(from>=count) return "limited";
  if(!enqueue) return from ? "retry" : "short";
  const jobs=Array.from({length:Math.min(Math.ceil(missing/batchSize),count-from)},(_,i)=>({
    id:[kind,scope,day,from+i].join("/"),examId,day,kind,part:scope,section:0,slot:0,
    batch:from+i,quantity:Math.min(batchSize,missing-i*batchSize),detail:JSON.stringify({focus,field,papers}),
  }));
  if(!jobs.length) return "short";
  await db.paperPreparation.createMany({data:jobs,skipDuplicates:true});
  return "pending";
}

export async function prepareDiagnosticBatch(job:PaperPreparation,lease:string){
  const {field,focus,papers=[]}=JSON.parse(job.detail!) as {field:string;focus:string;papers?:string[]};
  const exam=await prisma.exam.findFirstOrThrow({where:{id:job.examId,active:true},select:{code:true,name:true,status:true,configuration:{select:{sections:true}}}});
  // Private directory targets can be active without a public listing. Only
  // reviewed formats with a matching published subject may supply their scope.
  const formats=exam.status==="PUBLISHED"
    ? examPattern(exam.code,exam.configuration?.sections)?.parts ?? []
    : directoryDefaultParts(exam.code);
  const codes=validPaperCodes(exam.code,formats,{partCodes:papers});
  if (!codes) throw Error("Choose valid papers for this exam.");
  const chosen=formats.filter(p=>codes.includes(p.code));
  const parts=chosen.filter(p=>supportsFullPaper(p,exam.code));
  // Some alternatives share a generic subject (e.g. both AISSEE classes).
  // In that case only the selected section's syllabus can identify the right level.
  const restricted=chosen.length < formats.length;
  const allowedSubjects = restricted ? new Set(chosen.flatMap(p=>p.sections
    .flatMap(s=>s.subjectCode && !s.subjectCode.startsWith("PRACTICE_") ? [s.subjectCode] : []))) : null;
  if(exam.status!=="PUBLISHED" && (exam.status!=="DRAFT" || !parts.length)) throw Error("Verified syllabus passage unavailable");
  const topics=await prisma.syllabusTopic.findMany({where:{active:true,...(focus && field==="topic"?{title:focus}:{}),
    chapter:{active:true,unit:{active:true,examId:job.examId,subject:{active:true,status:"PUBLISHED",...(focus && field==="subject"?{name:focus}:{})}}}},
    select:{title:true,description:true,chapter:{select:{title:true,unit:{select:{subject:{select:{id:true,name:true,code:true}}}}}}},orderBy:{id:"asc"}});
  const subjects=await prisma.examSubject.findMany({where:{examId:job.examId,active:true,status:"PUBLISHED",subject:{active:true,status:"PUBLISHED"}},
    select:{subject:{select:{id:true,name:true,code:true}}},orderBy:{subjectId:"asc"}});
  const matchesPaper = (code:string|null) => !allowedSubjects || (code !== null && allowedSubjects.has(code));
  const choices=topics.filter(t=>matchesPaper(t.chapter.unit.subject.code))
    .map(t=>({subject:t.chapter.unit.subject,chapter:t.chapter.title,title:t.title,description:t.description}));
  if(!choices.length) for(const {subject} of subjects){
    if(!matchesPaper(subject.code)) continue;
    if(focus && field==="subject" && subject.name!==focus) continue;
    choices.push({subject,title:focus||subject.name,chapter:subject.name,description:null});
  }
  const sections=parts.flatMap(p=>p.sections.flatMap(section=>{
    const subject=subjects.find(s=>s.subject.code===section.subjectCode)?.subject;
    if(!subject || !section.scope || !section.mcqCount || (focus && (field==="topic" ? section.name : subject.name)!==focus)) return [];
    return [{subject,title:section.name,chapter:p.name,source:{text:section.scope,sources:[{label:p.name,url:p.sourceUrl!}]}}];
  }));
  let selected;
  const start=parseInt(hash(job.day+job.batch+job.failures).slice(0,8),16);
  for(let i=0;exam.status==="PUBLISHED" && i<Math.min(choices.length,25);i++){
    const c=choices[(start+i)%choices.length];
    const source=await getOfficialSyllabusExcerpt(job.examId,c.subject.id,c.title,c.description,c.chapter,c.subject.name,exam.code);
    if(source){selected={...c,source};break;}
  }
  if(!selected && sections.length) selected=sections[job.batch%sections.length];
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
