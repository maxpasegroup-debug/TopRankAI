import { beforeEach, describe, it, expect, vi } from "vitest";
import { additionalPapers } from "@/server/platform/additional-papers";
import { examPattern, questionQuotas, readExamPattern, supportsFullPaper } from "@/server/platform/patterns";
import { activeBlock, adaptiveOrder, timingLabel } from "@/server/platform/paper-clock";
import { attemptAnswerSchema } from "@/server/platform/validation";
import { evaluateResponse, writeOpenPrompt } from "@/server/ai/open-response";

const {generate}=vi.hoisted(()=>({generate:vi.fn()}));
vi.mock("@/server/ai/providers",()=>({generateStructured:generate,claudeReviewSchema:vi.fn()}));

describe("complete exam formats",()=>{
  const {CAT:[cat],IBPS_PO:[pre,main],UCEED:[uceed],NATA:[nata]}=additionalPapers;
  it("replaces older incomplete formats, preserves new types in storage, and reconciles marks and clocks",()=>{
    for (const [code,parts] of Object.entries(additionalPapers)) {
      expect(examPattern(code,{parts:[]})?.parts).toEqual(parts);
      for (const p of readExamPattern(JSON.parse(JSON.stringify({parts})))!.parts) {
        expect(supportsFullPaper(p,code),p.name).toBe(true);
        expect(p.sections.flatMap(s=>questionQuotas(s)).reduce((sum,[,count])=>sum+count,0)).toBe(p.totalQuestions);
      }
    }
    expect([cat,pre,main,uceed,nata].map(p=>[p.totalQuestions,p.totalMarks,p.durationMinutes])).toEqual([
      [68,204,120],[100,100,60],[172,225,190],[59,300,180],[53,200,180],
    ]);
  });
  it("separates CAT type-in answers from MCQ penalties",()=>{
    expect(cat.sections.filter(s=>s.numericalCount).map(s=>[s.questionCount,s.negativeMarks])).toEqual([[6,0],[11,0],[8,0]]);
    expect(cat.sections.filter(s=>s.mcqCount).every(s=>s.negativeMarks===1 && s.marksPerQuestion===3)).toBe(true);
    expect(cat.blocks!.map(b=>b.questions)).toEqual([24,22,22]);
  });
  it("keeps IBPS section weights and both descriptive tasks",()=>{
    expect(pre.sections.map(s=>s.totalMarks)).toEqual([30,30,40]);
    expect(main.sections.map(s=>s.totalMarks)).toEqual([60,60,20,60,15,10]);
    expect(main.blocks!.map(b=>b.minutes)).toEqual([45,35,35,45,30]);
    expect(main.sections.slice(-2).every(s=>s.response==="WRITTEN")).toBe(true);
    expect([...pre.sections,...main.sections].filter(s=>s.mcqCount).every(s=>s.options===5 && s.negativeMarks===s.marksPerQuestion/4)).toBe(true);
    for(const length of [6000,6001]) expect(attemptAnswerSchema.safeParse([{questionId:"essay",selected:["x".repeat(length)]}]).success).toBe(length===6000);
  });
  it("uses UCEED NAT, partial MSQ and MCQ marking followed by two drawings",()=>{
    expect(uceed.sections.map(s=>[s.questionCount,s.marksPerQuestion,s.negativeMarks])).toEqual([[14,4,0],[15,4,1],[28,3,0.71],[1,50,0],[1,50,0]]);
    expect(uceed.sections[1].partialCredit).toBe(true);
    expect(uceed.sections.slice(-2).every(s=>s.response==="DRAWING")).toBe(true);
    expect(supportsFullPaper({...uceed,sections:uceed.sections.map(s=>({...s,response:undefined}))})).toBe(false);
  });
  it("gives NATA 90 minutes of creative work and exactly 108 seconds per objective item",()=>{
    const paper={configSnapshot:nata,durationMinutes:180,questionIds:Array.from({length:53},(_,i)=>String(i))};
    const end=new Date(10800000);
    expect(activeBlock(paper,end,5399999)?.ids).toEqual(["0","1","2"]);
    for (let i=0;i<50;i++) {
      const now=5400000+i*108000;
      expect(activeBlock(paper,end,now)).toMatchObject({ids:[String(3+i)],end:now+108000,final:i===49});
    }
    expect(timingLabel(nata.blocks!)).toContain("50 × 108 seconds");
    expect(nata.sections.map(s=>s.questionCount)).toEqual([1,1,1,42,8]);
  });
  it("adapts within the remaining quota without changing frozen work",()=>{
    const ids=["a","b","c","d","e"];
    const qs=ids.map((id,i)=>({id,type:i<4?"SINGLE_CHOICE":"NUMERICAL",difficulty:["HARD","MEDIUM","EASY","HARD","EASY"][i]}));
    expect(adaptiveOrder(ids,1,qs,true)).toEqual(["a","b","d","c","e"]);
    expect(adaptiveOrder(ids,1,qs,false)).toEqual(ids);
    expect(adaptiveOrder(ids,2,qs,false)).toEqual(ids);
  });
});

describe("reviewed writing and drawing tasks",()=>{
  beforeEach(()=>generate.mockReset());
  const input={examId:"id",paper:"UCEED",section:"Sketching",kind:"DRAWING" as const,marks:50,syllabus:"Sketching",level:"INTERMEDIATE" as const,recent:[]};
  it("requires independent approval of the prompt and scoring guide",async()=>{
    const draft={ok:true,data:{text:"Draw a station",rubric:"Perspective and composition"}};
    generate.mockResolvedValueOnce(draft).mockResolvedValueOnce({ok:true,data:{approved:false}});
    await expect(writeOpenPrompt(input)).rejects.toThrow(/independent review/);
    generate.mockResolvedValueOnce(draft).mockResolvedValueOnce({ok:true,data:{approved:true}});
    expect(await writeOpenPrompt(input)).toMatchObject([{choices:[],numeric:null,difficulty:"MEDIUM",explanation:draft.data.rubric}]);
    expect(generate.mock.calls[3][0].role).toBe("review");
  });
  it("forwards the photo, bounds estimated marks, and never substitutes a zero for a provider error",async()=>{
    const work={examId:"id",userId:"student",text:"Draw",rubric:"Perspective",image:"png-data",maximum:50};
    generate.mockResolvedValueOnce({ok:true,data:{marks:35,feedback:"Improve scale"}});
    expect(await evaluateResponse(work)).toMatchObject({marks:35});
    const call=generate.mock.calls[0][0];
    expect(call.image).toBe(work.image);
    expect(call.schema.safeParse({marks:51,feedback:"Above maximum"}).success).toBe(false);
    generate.mockResolvedValueOnce({ok:false});
    await expect(evaluateResponse(work)).rejects.toThrow();
  });
});
