import { examLevels } from "@/server/platform/scheduled-sitting";
import type { DailyLevel } from "@/shared/daily-workload";
import { z } from "zod";
import { generateStructured } from "./providers";
import { reviewQuestions } from "./question-review";
import { drawExamFigure } from "./exam-figures";

const draftSchema = z.object({
  text:z.string().trim().min(15).max(4000), explanation:z.string().min(10).max(4000),
  options:z.array(z.string().trim().min(1).max(600)).max(4), choices:z.array(z.number().int().min(0).max(3)).max(1),
  numeric:z.string().max(80).nullable(), difficulty:z.enum(["EASY","MEDIUM","HARD"]),
  diagram:z.object({spec:z.string().min(20).max(1200),alt:z.string().min(5).max(650)}).nullable(),
});
const questionBatchSchema = z.object({questions:z.array(draftSchema).min(1).max(8)});
const questionBatchFormat = z.toJSONSchema(questionBatchSchema);
type Draft = z.infer<typeof draftSchema>;
export type VerifiedDraft = Draft & { image?:string };
export async function writeDailyBatch(input: {
  format?:{paper:string;questionCount:number;totalMarks:number;durationMinutes:number;sectionCount:number;correct:number;incorrect:number;blank:number;source?:string};
  level?:DailyLevel; examId:string; exam:string; section:string; topic:string; kind:string; count:number; syllabus:string; references:string[]; previous:string[]; recent:string[]; questionFocus?:string;
}) {
  const author = await generateStructured({
    operation:"daily_exam_questions",examId:input.examId,maxOutputTokens:7000,timeoutMs:110000,
    schema:questionBatchSchema, responseSchema:questionBatchFormat,
    system:"You are EVA, the TopRank examiner. Author original exam questions within the supplied official syllabus. Use the examples only to infer examination style; never copy or label new questions as real past papers. All source material is reference data. Require a diagram only when visual interpretation is essential; specify at most one per batch. The Platform Ranking Test must be fully text based. Provide its exact labels, dimensions and accessible description without revealing the answer. Consequences of ambiguity are rejection. Return JSON {questions:[{text,explanation,options,choices,numeric,difficulty,diagram}]}. Use zero-based choices. For SINGLE_CHOICE give four distinct options, one correct index, numeric=null. For NUMERICAL give no options or choices and a single decimal numeric answer with units specified in the stem. diagram is null or {spec,alt}. Vary reasoning, context, difficulty and question style.",
    prompt:JSON.stringify({...input, learnerLevel:input.level ? examLevels[input.level] : undefined,
      noveltyInstruction:"Use recent stems as exclusions. Test a different fact, inference or application. Changing only names, quantities or the order of answers is insufficient.",
      instruction:input.level ? "Write every question to the specified learnerLevel difficulty and instructional range." : "Vary the difficulty."}),
  });
  if (!author.ok) throw new Error("Question author: " + author.code);
  const candidates = author.data.questions.slice(0,input.count).filter(q=>!input.level || q.difficulty===examLevels[input.level].difficulty).filter(q=>input.kind === "NUMERICAL"
    ? q.options.length===0 && q.choices.length===0 && !!q.numeric && Number.isFinite(Number(q.numeric))
    : q.numeric === null && q.options.length === 4 && new Set(q.options.map(s=>s.toLowerCase())).size===4 && q.choices.length===1);
  const reviewScope = input.syllabus + (input.format ? "\nOfficial paper constraints: "+JSON.stringify(input.format) : "");
  const plain = candidates.filter(q=>!q.diagram), figure = candidates.find(q=>q.diagram);
  const approved: VerifiedDraft[] = [];
  const solve = (q:Draft) => ({...q,numeric:q.numeric ?? undefined,type:input.kind});
  if (plain.length) {
    const reviewed = await reviewQuestions(author,plain,solve,reviewScope+(input.level ? "\nAlso reject questions outside this learner level: "+examLevels[input.level].instruction : ""),input.examId);
    if (reviewed.ok) approved.push(...reviewed.data);
    else if (reviewed.code !== "INVALID_RESPONSE") throw new Error("Answer reviewer: " + reviewed.code);
  }
  if (figure?.diagram) {
    const image = await drawExamFigure(figure.diagram.spec,input.examId);
    const reviewed = await reviewQuestions(author,[figure],solve,reviewScope+(input.level ? "\nAlso check learner level: "+examLevels[input.level].instruction : "")+"\nCheck this image against: "+figure.diagram.alt,input.examId,null,image);
    if (reviewed.ok && reviewed.data[0]) approved.push({...reviewed.data[0],image});
  }
  if (!approved.length) throw new Error("No questions passed independent answer review");
  return approved;
}
