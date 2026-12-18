import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";

// Machine verification is distinct from editorial approval and never sets approvedById.
// Include every field used to select, present or score an item, but not scheduling tags.
export const bankFields = {
  id:true, sourceType:true, status:true, active:true, reviewStatus:true, text:true, type:true,
  language:true, difficulty:true, topicId:true, syllabusRef:true, explanation:true,
  numericalAnswer:true, source:true, approvedAt:true, figureAlt:true, figure:{select:{questionId:true}},
  subject:{select:{id:true, code:true, name:true, active:true, status:true}},
  options:{orderBy:[{order:"asc"},{id:"asc"}],select:{code:true,order:true,text:true,active:true,isCorrect:true}},
  exams:{orderBy:{examId:"asc"},select:{examId:true,category:true,status:true,active:true,
    marks:true, negativeMarks:true, scoringMode:true,exam:{select:{code:true,name:true}}}},
} satisfies Prisma.QuestionSelect;
export type BankItem = Prisma.QuestionGetPayload<{select: typeof bankFields}>;

export function bankFingerprint(q:BankItem) {
  const e=q.exams[0], s=q.subject;
  if(!q.active || q.status!=="PUBLISHED" || q.reviewStatus!=="REVIEWED" ||
    q.sourceType!=="AI_GENERATED" || !q.approvedAt || q.figure || q.figureAlt || !q.explanation?.trim() ||
    !q.text.trim() || !s.active || s.status!=="PUBLISHED" || !e?.active || e.status!=="PUBLISHED" ||
    q.exams.length!==1 || !e.category?.trim() || !(Number(e.marks)>0) || !(Number(e.negativeMarks)>=0)) return null;
  const opts=q.options;
  if(q.type==="DRAWING"||q.type==="WRITTEN"){
    if(opts.length||q.numericalAnswer||q.explanation.trim().length<60)return null;
  }else if(q.type==="NUMERICAL"){
    if(opts.length || !q.numericalAnswer?.trim() || !Number.isFinite(Number(q.numericalAnswer)))return null;
  }else{
    if(!["SINGLE_CHOICE","MULTIPLE_CHOICE"].includes(q.type)||opts.length<2||opts.length>5||
      opts.some(o=>!o.active||!o.text.trim())||new Set(opts.map(o=>o.text.trim().toLowerCase())).size!==opts.length)return null;
    const n=opts.filter(o=>o.isCorrect).length;
    if(!n||n===opts.length||q.type==="SINGLE_CHOICE"&&n!==1)return null;
  }
  return createHash("sha256").update(JSON.stringify([
    "bank-v1",q.id,q.type,q.text,q.explanation,q.numericalAnswer,q.language,q.difficulty,q.topicId,q.syllabusRef,
    q.source,q.approvedAt,s.id,s.code,s.name,e.examId,e.exam.code,e.exam.name,e.category,
    String(e.marks),String(e.negativeMarks),e.scoringMode,opts.map(o=>[o.code,o.order,o.text,o.isCorrect])
  ])).digest("hex");
}
export function agrees(q: BankItem, answer:{clear:boolean; choices:number[]; numeric:string|null}){
  if(q.type==="DRAWING"||q.type==="WRITTEN"||!answer.clear || !bankFingerprint(q)) return false;
  if(q.type==="NUMERICAL"){
    if(answer.choices.length || !answer.numeric || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(answer.numeric.trim())) return false;
    const v=Number(q.numericalAnswer);
    return Math.abs(Number(answer.numeric)-v)<=1e-8*Math.max(1,Math.abs(v));
  }
  const key=q.options.flatMap((o,i)=>o.isCorrect?[i]:[]);
  return !answer.numeric && answer.choices.length===key.length && key.every(i=>answer.choices.includes(i));
}
