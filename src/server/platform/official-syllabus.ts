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
// Never replace a subject, stage or exam with a different one just because
// its page was fetched later. Require the same title and an explicit new year.
export function newerEdition<T extends { label:string; url:string }>(source:T, rows:T[]):T {
  const title = (label:string) => label.toLowerCase().replace(/\b(?:20\d{2}|revised|updated|official)\b/g," ").replace(/[^a-z0-9]+/g," ").trim();
  const year = (label:string) => Number(label.match(/\b20\d{2}\b/)?.[0] ?? 0);
  const key = title(source.label);
  if (!year(source.label) || key.length < 10) return source;
  return rows.reduce((best, row) =>
    year(row.label) > year(best.label) && title(row.label) === key && row.url.startsWith("https://")
      ? row : best, source);
}

export async function officialSyllabus(code:string,examId:string) {
  const pinned=syllabusReference(code);
  const rows=await prisma.syllabusSource.findMany({where:{examId,kind:"SYLLABUS",status:"IMPORTED",contentHash:{not:null}},select:{label:true,url:true},orderBy:{fetchedAt:"desc"}});
  if (pinned) return newerEdition(pinned,rows);
  return rows.find(r=>/syllab|curricul/i.test(r.label) && /^https:\/\//.test(r.url) && new URL(r.url).pathname.length>1) ?? null;
}
