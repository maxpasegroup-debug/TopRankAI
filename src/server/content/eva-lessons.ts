import { prisma } from "@/server/db";
import { ValidationApiError } from "@/server/api/errors";
import { assertReviewedPublication } from "./editorial";
import { lessonBodySchema } from "@/shared/lesson-content";

export async function evaLessons(examId:string, query:string) {
  const published = {status:"PUBLISHED" as const, active:true};
  const words = [...new Set(query.match(/[\p{L}\p{N}]{4,}/gu) ?? [])].slice(0,8);
  if (!words.length) return [];
  const lessons = await prisma.lesson.findMany({
    where:{...published,chapter:{...published,subject:{...published,examSubjects:{some:{...published,examId,exam:published}}}},
      OR:words.flatMap(word=>[{title:{contains:word,mode:"insensitive" as const}},{chapter:{title:{contains:word,mode:"insensitive" as const}}}])},
    select:{id:true,title:true,body:true},orderBy:{id:"asc"},take:8,
  });
  const sources=await prisma.contentSource.findMany({where:{entity:"LESSON",entityId:{in:lessons.map(x=>x.id)},siaIncluded:true,reviewedAt:{not:null}},
    select:{entityId:true,attribution:true}});
  const references=[];
  for (const lesson of lessons) {
    const source=sources.find(s=>s.entityId===lesson.id);
    if (!source) continue;
    try { await assertReviewedPublication(prisma,"LESSON",lesson.id); }
    catch(error) { if(error instanceof ValidationApiError) continue; throw error; }
    const body=lessonBodySchema.safeParse(lesson.body);
    if (body.success) references.push({title:lesson.title, attribution:source.attribution,
      passages:body.data.sections.filter(s=>s.kind==="CONCEPT"||s.kind==="EXAMPLE").slice(0,2).map(s=>s.text.slice(0,800))});
    if(references.length===2) break;
  }
  return references;
}
