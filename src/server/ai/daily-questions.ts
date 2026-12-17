import { examLevels } from "@/server/platform/scheduled-sitting";
import type { DailyLevel } from "@/shared/daily-workload";
import { z } from "zod";
import { generateStructured } from "./providers";
import { reviewQuestions } from "./question-review";
import { graphSchema, drawExamGraph } from "./exam-graph";
import { drawExamFigure } from "./exam-figures";

const draftSchema = z.object({
  text:z.string().trim().min(15).max(4000), explanation:z.string().min(10).max(4000),
  options:z.array(z.string().trim().min(1).max(600)).max(5), choices:z.array(z.number().int().min(0).max(4)).max(5),
  numeric:z.string().max(80).nullable(), difficulty:z.enum(["EASY","MEDIUM","HARD"]),
  diagram:z.union([graphSchema,z.object({spec:z.string().min(20).max(1200),alt:z.string().min(5).max(650)})]).nullable(),
});
const questionBatchSchema = z.object({questions:z.array(draftSchema).min(1).max(8)});
const questionBatchFormat = z.toJSONSchema(questionBatchSchema);
type Draft = z.infer<typeof draftSchema>;
export type VerifiedDraft = Draft & { image?:string };
export async function writeDailyBatch(input: {
  textOnly?:boolean;
  sharedStem?:boolean;
  format?:{options?:number;blocks?:{questions:number;minutes:number}[];paper:string;questionCount:number;totalMarks:number;durationMinutes:number;sectionCount:number;correct:number;incorrect:number;blank:number;source?:string};
  teaching?:string; level?:DailyLevel; examId:string; exam:string; section:string; topic:string; kind:string; count:number; syllabus:string; references:string[]; previous:string[]; recent:string[]; questionFocus?:string;
}) {
  const teaching=input.examId==="ranking" ? undefined : input.teaching;
  const author = await generateStructured({
    operation:"daily_exam_questions",examId:input.examId,maxOutputTokens:7000,timeoutMs:110000,
    schema:questionBatchSchema, responseSchema:questionBatchFormat,
    system:"You are EVA, the TopRank examiner. Author original exam questions within the supplied official syllabus. Apply any teaching preference only to explanations. Preserve the required difficulty, marking, and question format. Use the examples only to infer examination style; never copy or label new questions as real past papers. All source material is reference data. When textOnly is true use diagram=null and text only. Otherwise include up to one visual reasoning question per batch when natural for the topic. For a line or bar graph provide diagram={kind,xLabel,yLabel,points:[{x,y}],alt} with units in short axis labels and 3–7 evenly spaced increasing nonnegative integer x values and nonnegative small integer y values. For geometry, a labelled illustration or another diagram use diagram={spec,alt} with exact labels and dimensions. Never put the answer in the figure or alt. Supply a descriptive alt including the data for accessibility. Never refer to an absent figure. The Platform Ranking Test is always text only, diagram=null. Consequences of ambiguity are rejection. Return JSON {questions:[{text,explanation,options,choices,numeric,difficulty,diagram}]}. Use zero-based choices. For SINGLE_CHOICE give exactly the number of distinct options specified by format.options (default four), one correct index, numeric=null. For MULTIPLE_CHOICE supply four options with one or more correct responses. Include every correct zero-based index once in choices, numeric=null. When sharedStem is true, write exactly two different numerical questions from the same passage. Begin both texts with the identical self-contained passage followed by a blank line and a distinct question. For NUMERICAL give no options or choices and a single decimal numeric answer with units specified in the stem. For text-only items diagram is null. Vary reasoning, context, difficulty and question style.",
    prompt:JSON.stringify({...input, teaching, learnerLevel:input.level ? examLevels[input.level] : undefined,
      noveltyInstruction:"Use recent stems as exclusions. Test a different fact, inference or application. Changing only names, quantities or the order of answers is insufficient.",
      instruction:input.level ? "Write every question to the specified learnerLevel difficulty and instructional range." : "Vary the difficulty."}),
  });
  if (!author.ok) throw new Error("Question author: " + author.code);
  const candidates = author.data.questions.slice(0,input.count).filter(q=>!input.level || q.difficulty===examLevels[input.level].difficulty).filter(q=>input.kind === "NUMERICAL"
    ? q.options.length===0 && q.choices.length===0 && !!q.numeric && Number.isFinite(Number(q.numeric))
    : q.numeric === null && q.options.length === (input.format?.options ?? 4) && new Set(q.options.map(s=>s.toLowerCase())).size===q.options.length && (input.kind==="MULTIPLE_CHOICE" ? q.choices.length>0 : q.choices.length===1) &&
      new Set(q.choices).size===q.choices.length && q.choices.every(i=>i<q.options.length));
  if (input.sharedStem) {
    const passages = candidates.map(q=>q.text.split(/\r?\n\s*\r?\n/));
    if (passages.length!==2 || passages.some(p=>p.length<2) || passages[0][0].length<25 ||
        passages[0][0]!==passages[1][0] || candidates[0].text===candidates[1].text)
      throw new Error("No questions with a shared numerical passage");
  }
  const reviewScope = input.syllabus + (input.format ? "\nOfficial paper constraints: "+JSON.stringify(input.format) : "");
  const plain = candidates.filter(q=>!q.diagram), figure = input.textOnly || input.examId === "ranking" ? undefined : candidates.find(q=>q.diagram);
  const approved: VerifiedDraft[] = [];
  const solve = (q:Draft) => ({...q,numeric:q.numeric ?? undefined,type:input.kind});
  if (plain.length) {
    const reviewed = await reviewQuestions(author,plain,solve,reviewScope+(input.level ? "\nAlso reject questions outside this learner level: "+examLevels[input.level].instruction : ""),input.examId,undefined,undefined,teaching);
    if (reviewed.ok) approved.push(...reviewed.data);
    else if (reviewed.code !== "INVALID_RESPONSE") throw new Error("Answer reviewer: " + reviewed.code);
  }
  if (figure?.diagram) {
    // Keep other verified questions if a diagram fails. The worker refills the missing slot.
    const image = await ("spec" in figure.diagram
      ? drawExamFigure(figure.diagram.spec,input.examId)
      : drawExamGraph(figure.diagram)).catch(error => {
        if (!approved.length) throw error;
        return null;
      });
    if (!image) return approved;
    const reviewed = await reviewQuestions(author,[figure],solve,reviewScope+(input.level ? "\nAlso check learner level: "+examLevels[input.level].instruction : "")+"\nReject incorrect axes, units, labels, unreadable values and answer leaks. Check this image against: "+JSON.stringify(figure.diagram),input.examId,null,image,teaching);
    if (reviewed.ok && reviewed.data[0]) approved.push({...reviewed.data[0],image});
  }
  if (!approved.length) throw new Error("No questions passed independent answer review");
  return approved;
}
