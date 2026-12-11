import { directoryRecords } from "@/data/exam-directory";
import { getExamGuide } from "@/data/exam-guides";
import { canonicalExamCode } from "@/shared/exam-directory";
import manifest from "../../../syllabus/sources.json";
import { prisma } from "@/server/db";

export function syllabusReference(code:string) {
  const canonical=canonicalExamCode(code);
  const entries=manifest.filter(s=>canonicalExamCode(s.examCode)===canonical);
  const pinned=entries.find(s=>s.syllabusUrl) ?? entries.find(s=>/syllabus/i.test(s.label)) ?? entries[0];
  if(pinned) return {url:pinned.syllabusUrl || pinned.url,label:pinned.label};
  const entry=directoryRecords.find(e=>e.code===canonical);
  if(!entry) return null;
  const guide=getExamGuide(entry);
  if(guide.contentLevel==="category") return null;
  const source=guide.sources.find(s=>/syllab/i.test(s.title) && new URL(s.url).pathname!=="/");
  return source ? {url:source.url,label:source.title} : null;
}
export async function officialSyllabus(code:string,examId:string) {
  const pinned=syllabusReference(code);
  if(pinned) return pinned;
  const rows=await prisma.syllabusSource.findMany({where:{examId,kind:"SYLLABUS",status:"IMPORTED",contentHash:{not:null}},select:{label:true,url:true},orderBy:{fetchedAt:"desc"}});
  return rows.find(r=>/syllab|curricul/i.test(r.label) && /^https:\/\//.test(r.url) && new URL(r.url).pathname.length>1) ?? null;
}
