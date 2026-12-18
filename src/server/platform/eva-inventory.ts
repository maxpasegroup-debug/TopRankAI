import type { Prisma } from "@/generated/prisma/client";
import { approvedInventory } from "@/server/question/authoring";
import { questionQuotas, type PatternPart } from "./patterns";
import { addDays } from "./utils";
import { StudyMessage } from "./public-message";
import { examLevels } from "./scheduled-sitting";
import type { CandidateExam } from "./candidate";
import { reviewedPaperPrice } from "@/shared/eva-training";
import { evaRevision, inventoryOnly } from "@/server/ai/eva-policy";
import { dailyPaperCost } from "@/shared/activity-prices";

export function regionalLanguage(preference?:string|null) {
  switch(preference?.toLowerCase()){
    case "ta": case "tamil": return "Tamil";
    case "kn": case "kannada": return "Kannada";
    default: return "Malayalam";
  }
}
export function matchesLanguage(language:string, text:string, options:string[]){
  const script=language==="Tamil"?/\p{Script=Tamil}/u:language==="Kannada"?/\p{Script=Kannada}/u:/\p{Script=Malayalam}/u;
  return [text,...options].every(s=>script.test(s));
}
export const paperPrice = (n: number) =>
  evaRevision() ? reviewedPaperPrice(n) : dailyPaperCost(n);

// This read-only selection is repeated under the account lock at confirmation.
export async function scheduledInventory(
  tx: Prisma.TransactionClient,
  userId: string,
  exam: CandidateExam,
  part: PatternPart,
  day: Date,
  priorities: string[],
) {
  const ids: string[] = [];
  const counts = new Map<string,number>();
  if (!evaRevision()) return {ids, counts, cost:dailyPaperCost(part.totalQuestions), reviewed:false};

  const papers = await tx.dailyExam.findMany({
    where: {
      userId,
      examId: exam.examId,
      scheduledDate: { gte: addDays(day, -14) },
    },
    select: { questionIds: true, scheduledDate: true },
  });
  const blocked = new Set(
    papers
      .filter((p) => p.scheduledDate >= addDays(day, -7))
      .flatMap((p) => p.questionIds),
  );
  const recent = new Set(papers.flatMap((p) => p.questionIds));
  const other = await tx.paperPreparation.findMany({
    where: {
      targetId: exam.targetId,
      day: { gte: addDays(day, -7).toISOString().slice(0, 10) },
      sittingKey: { not: null },
      state: { notIn: ["failed", "superseded"] },
    },
    select: { sittingKey: true },
    distinct: ["sittingKey"],
  });
  const tags = other.map((p) => "scheduled:" + p.sittingKey);
  const used = new Set<string>();
  let repeats = 0;
  const missing = (name: string) =>
    new StudyMessage(
      "There aren’t enough independently reviewed questions for " +
        name +
        ". No credits were spent.",
    );
  for (const [index,section] of part.sections.entries()) {
    if (!section.subjectCode) continue;
    const language=part.code==="DEGREE_PRELIM" && section.name==="Regional Language"
      ? regionalLanguage((await tx.user.findUnique({where:{id:userId},select:{preferredLanguage:true}}))?.preferredLanguage)
      : null;
    for (const [type, quota] of questionQuotas(section)) {
      if (!quota) continue;
      const rows = await tx.question.findMany({
        where: {
          status: "PUBLISHED",
          active: true,
          reviewStatus: "REVIEWED",
          explanation: { not: null },
          sourceType: { not: "SEED" },
          type,
          subject: {
            code: section.subjectCode,
            status: "PUBLISHED",
            active: true,
          },
          exams: {
            some: {
              examId: exam.examId,
              active: true,
              status: "PUBLISHED",
              category: section.name,
              marks: Number(section.marksPerQuestion.toFixed(2)),
              negativeMarks: Number(section.negativeMarks.toFixed(2)),
            },
          },
          id: { notIn: [...blocked, ...ids] },
          ...(tags.length ? { NOT: { tags: { hasSome: tags } } } : {}),
        },
        select: {
          id: true,
          text: true,
          explanation: true,
          topic: { select: { title: true } },
          difficulty: true,
          syllabusRef: true,
          numericalAnswer: true,
          options: {
            where: { active: true },
            select: { text: true, isCorrect: true },
          },
        },
        orderBy: { id: "asc" },
        take: 3000,
      });
      const topic = (r: (typeof rows)[number]) =>
        r.topic?.title || r.syllabusRef || "";
      const score = (r: (typeof rows)[number]) =>
        Number(priorities.includes(topic(r))) * 4 +
        Number(r.difficulty === examLevels[exam.level].difficulty) * 2 +
        Number(!recent.has(r.id));
      const seen = new Map<string, number>();
      const approved = await approvedInventory(
        tx,
        rows.map((r) => r.id),
      );
      const ranked = rows
        .filter((row) => approved.has(row.id))
        .sort((a, b) => score(b) - score(a))
        .map((r) => {
          const round = seen.get(topic(r)) ?? 0;
          seen.set(topic(r), round + 1);
          return { r, round };
        })
        .sort((a, b) => a.round - b.round);
      let count = 0;
      // A paired numerical passage is indivisible. Never take a single orphan or mix passages.
      if(section.sharedStem){
        const pairs=new Map<string,typeof rows>();
        for(const {r} of ranked){
          const [passage,...rest]=r.text.split(/\r?\n\s*\r?\n/);
          if(passage.length<25||!rest.join("").trim()||!r.numericalAnswer?.trim()||r.options.length||
            !r.explanation?.trim()||!topic(r)||recent.has(r.id))continue;
          const group=pairs.get(passage)??[];
          group.push(r);
          pairs.set(passage,group);
        }
        for(const group of pairs.values()){
          if(group.length!==quota)continue;
          const stems=group.map(q=>q.text.toLowerCase().replace(/[^\p{L}\p{N}]/gu,""));
          if(new Set(stems).size!==quota||stems.some(s=>used.has(s)))continue;
          stems.forEach(s=>used.add(s));
          ids.push(...group.map(q=>q.id));
          count=quota;
          break;
        }
        counts.set(index+"/"+type,count);
        continue;
      }
      for (const { r } of ranked) {
        if(language && (!matchesLanguage(language,r.text,r.options.map(o=>o.text))||r.syllabusRef!==language+" language"))continue;
        const stem = r.text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
        if (!stem || used.has(stem) || !r.explanation?.trim() || !topic(r))
          continue;
        if (recent.has(r.id) && repeats >= Math.floor(part.totalQuestions / 5))
          continue;
        const correct = r.options.filter((o) => o.isCorrect).length;
        if (
          section.response ? r.options.length!==0 || !!r.numericalAnswer || r.explanation.trim().length<60
            : type === "NUMERICAL"
            ? !r.numericalAnswer?.trim()
            : r.options.length !== (section.options ?? 4) ||
              !correct ||
              correct === r.options.length ||
              (type === "SINGLE_CHOICE" && correct !== 1) ||
              r.options.some((o) => !o.text.trim())
        )
          continue;
        ids.push(r.id);
        used.add(stem);
        if (recent.has(r.id)) repeats++;
        if (++count === quota) break;
      }
      counts.set(index+"/"+type,count);
    }
  }
  const reviewed = ids.length === part.totalQuestions;
  if (!reviewed && inventoryOnly()) throw missing(part.name);
  // A student with only the registration bonus can still prepare one full exam.
  const price = reviewed ? reviewedPaperPrice(part.totalQuestions) : dailyPaperCost(part.totalQuestions);
  const cost = exam.monthlyUntil ? price : Math.min(price, dailyPaperCost(part.totalQuestions));
  return {ids, counts, reviewed, cost};
}

export async function paperQuote(...input: Parameters<typeof scheduledInventory>) {
  try {
    const {reviewed,cost} = await scheduledInventory(...input);
    return {reviewed,cost};
  } catch(error) {
    if (inventoryOnly() && error instanceof StudyMessage) return {reviewed:true, cost:reviewedPaperPrice(input[3].totalQuestions)};
    throw error;
  }
}
