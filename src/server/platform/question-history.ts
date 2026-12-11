import type { PaperPreparation, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { addDays } from "./utils";

export type QuestionExposure = {
  id: string; text: string; lastDay: string; type: string; difficulty: string;
  subjectId: string; category: string | null; reviewed: boolean;
};

// A repeated question keeps its canonical ID. Look up the most recent sitting in which it appeared,
// including work already accepted by another generator before the final paper is published.
export async function exposureHistory(job: PaperPreparation, db: Prisma.TransactionClient = prisma) {
  const since = addDays(new Date(job.day + "T00:00:00Z"), -14).toISOString().slice(0, 10);
  if (!job.targetId) return [];
  return db.$queryRaw<QuestionExposure[]>`
    WITH learner AS (SELECT "userId" FROM "CandidateExamTarget" WHERE id=${job.targetId}),
    runs AS (
      SELECT DISTINCT 'scheduled:' || p."sittingKey" AS tag, p.day FROM "PaperPreparation" p
      JOIN "CandidateExamTarget" t ON t.id=p."targetId" JOIN learner l ON l."userId"=t."userId"
      WHERE p."examId"=${job.examId} AND p.day BETWEEN ${since} AND ${job.day} AND p.written>0 AND p.state<>'superseded'
    ), seen AS (
      SELECT unnest(d."questionIds") AS id, to_char(d."scheduledDate",'YYYY-MM-DD') AS day
      FROM "DailyExam" d JOIN learner l ON l."userId"=d."userId"
      WHERE d."examId"=${job.examId} AND d."scheduledDate" BETWEEN ${since}::date AND ${job.day}::date
      UNION ALL
      SELECT q.id,r.day FROM runs r JOIN "Question" q ON q.tags @> ARRAY[r.tag]
    ), latest AS (SELECT id,max(day) AS day FROM seen GROUP BY id)
    SELECT q.id,q.text,q.type::text AS type,q.difficulty::text AS difficulty,q."subjectId",e.category,
      l.day AS "lastDay",(q.active AND q."reviewStatus"='REVIEWED' AND e.active AND e.status='PUBLISHED'
        AND 'eva-reviewed'=ANY(q.tags)) AS reviewed
    FROM latest l JOIN "Question" q USING(id) JOIN "QuestionExam" e ON e."questionId"=q.id AND e."examId"=${job.examId}
    ORDER BY l.day DESC,q.id
  `;
}

// Keep frozen learner papers for results and review. Only the short-lived generation references expire.
export async function pruneExposureReferences(today: string) {
  const cutoff = addDays(new Date(today+"T00:00:00Z"),-14).toISOString().slice(0,10);
  await prisma.$transaction(async tx => {
    const runs = await tx.paperPreparation.findMany({
      where:{day:{lt:cutoff},sittingKey:{not:null}}, distinct:["sittingKey"], take:100, select:{sittingKey:true},
    });
    const keys = runs.flatMap(r=>r.sittingKey ? [r.sittingKey] : []);
    if (!keys.length) return;
    const tags = keys.map(k=>"scheduled:"+k);
    await tx.$executeRaw`UPDATE "Question" SET tags=ARRAY(SELECT tag FROM unnest(tags) tag WHERE NOT tag=ANY(${tags}::text[]))
      WHERE tags && ${tags}::text[]`;
    await tx.paperPreparation.deleteMany({where:{day:{lt:cutoff},sittingKey:{in:keys}}});
  });
}

export function eligibleRepeat(history: QuestionExposure[], job: PaperPreparation, subjectId: string, section: string, difficulty: string) {
  if (job.written || job.quantity < 5) return undefined;
  const cutoff = addDays(new Date(job.day + "T00:00:00Z"), -7).toISOString().slice(0,10);
  return history.find(q => q.lastDay < cutoff && q.reviewed && q.category === section &&
    q.subjectId === subjectId && q.type === job.kind && q.difficulty === difficulty);
}
