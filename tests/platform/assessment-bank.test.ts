import {describe,expect,it,vi} from "vitest";
import type { PaperPreparation,Prisma } from "@/generated/prisma/client";
import { selectedCategories, type CheckItem } from "@/server/platform/learning-check";
import { examPatterns } from "../../prisma/platform-seed/patterns";
import { supplement,prepareDiagnosticBatch } from "@/server/platform/assessment-bank";

const mock=vi.hoisted(()=>({
  exam:vi.fn(async()=>({name:"Example",code:"EX",status:"PUBLISHED"})),
  subjects:vi.fn(async()=>[{subject:{name:"Algebra",id:"math",code:"MATH"}}]),
  schedule:vi.fn(),read:vi.fn(),update:vi.fn(),author:vi.fn(),source:vi.fn(),novelty:vi.fn(),
}));
vi.mock("@/server/db",()=>({prisma:{
  exam:{findFirstOrThrow:mock.exam},
  syllabusTopic:{findMany:async()=>[]},
  examSubject:{findMany:mock.subjects},
  paperPreparation:{findMany:mock.read,updateMany:mock.update}
}}));
vi.mock("@/server/ai/daily-questions",()=>({writeDailyBatch:mock.author}));
vi.mock("@/server/ai/question-novelty",()=>({checkQuestionNovelty:mock.novelty}));
vi.mock("@/server/platform/syllabus-sources",()=>({getOfficialSyllabusExcerpt:mock.source}));
const db={paperPreparation:{findMany:mock.read,createMany:mock.schedule}} as unknown as Prisma.TransactionClient;
describe("Assessment questions",()=>{
  it("queues only the gap on explicit request, checks sources, reviews text items and excludes prior exposure",async()=>{
    const items:CheckItem[]=[];
    mock.read.mockResolvedValue([]);
    const fill=(queue:boolean)=>supplement(db,"ex","2026-12-17","","topic",items,[],9,queue);
    expect(await fill(false)).toBe("short");
    expect(mock.schedule).not.toHaveBeenCalled();
    expect(await fill(true)).toBe("pending");
    const jobs=mock.schedule.mock.calls[0][0].data;
    expect(jobs).toHaveLength(2);
    expect(mock.schedule.mock.calls[0][0].skipDuplicates).toBe(true);
    mock.source.mockResolvedValueOnce(null);
    await expect(prepareDiagnosticBatch(jobs[0] as PaperPreparation,"lease")).rejects.toThrow("Verified syllabus");
    expect(mock.author).not.toHaveBeenCalled();
    mock.source.mockResolvedValue({text:"Equations",sources:[]});
    const question={text:"Solve x + 1 = 3",choices:[1],options:["1","2","3","4"],difficulty:"EASY",explanation:"Subtract one."};
    mock.author.mockResolvedValue([question,{...question,image:"figure"}]);
    mock.novelty.mockImplementation(async q=>q);
    await prepareDiagnosticBatch(jobs[0],"lease");
    expect(mock.novelty.mock.calls[0][0]).toHaveLength(1);
    const result=mock.update.mock.calls[0][0].data;
    expect(result.items[0]).toMatchObject({key:1,stem:question.text,subject:"Algebra"});
    mock.read.mockResolvedValue([result,result,{state:"pending",items:[{stem:"Not approved"}]}]);
    expect(await fill(true)).toBe("pending");
    expect(items).toHaveLength(1);
    expect(mock.schedule).toHaveBeenCalledTimes(1);
    const next:CheckItem[]=[];
    await supplement(db,"ex","2026-12-17","","topic",next,items,10,false);
    expect(next).toEqual([]);
  });
  it("offers a bounded retry for failed batches without creating jobs on a page load",async()=>{
    const day="2026-12-17",failed={day,state:"failed"};
    const fill=(enqueue:boolean)=>supplement(db,"ex",day,"","topic",[],[],10,enqueue);
    mock.schedule.mockClear();
    mock.read.mockResolvedValue([failed,failed]);
    expect(await fill(false)).toBe("retry");
    expect(mock.schedule).not.toHaveBeenCalled();
    expect(await fill(true)).toBe("pending");
    expect(mock.schedule.mock.calls[0][0].data.map((job:PaperPreparation)=>job.batch)).toEqual([2,3]);
    mock.read.mockResolvedValue([failed,failed,failed,failed]);
    expect(await fill(true)).toBe("limited");
    expect(mock.schedule).toHaveBeenCalledTimes(1);
  });

  it("permits an active private NORCET target only with a matching reviewed section",async()=>{
    const job={examId:"ex",day:"2026-12-17",batch:1,failures:0,quantity:5,detail:JSON.stringify({field:"topic",focus:"",papers:["STAGE_I"]})} as PaperPreparation;
    const exam={name:"AIIMS NORCET",code:"AIIMS_NORCET",status:"DRAFT"};
    mock.author.mockClear();
    mock.exam.mockResolvedValueOnce(exam);
    await expect(prepareDiagnosticBatch(job,"lease")).rejects.toThrow("Verified syllabus");
    expect(mock.author).not.toHaveBeenCalled();
    mock.exam.mockResolvedValueOnce(exam);
    mock.subjects.mockResolvedValueOnce([{subject:{name:"Nursing",id:"nursing",code:"PRACTICE_AIIMS_NORCET"}}]);
    mock.read.mockResolvedValueOnce([]);
    mock.author.mockResolvedValueOnce([{text:"Nursing question",choices:[1],options:["a","b","c","d"],difficulty:"EASY",explanation:"Reviewed."}]);
    mock.novelty.mockImplementation(async q=>q);
    await prepareDiagnosticBatch(job,"lease");
    expect(mock.author).toHaveBeenCalledWith(expect.objectContaining({topic:"Nursing",syllabus:expect.stringContaining("NORCET Stage I nursing"),references:[expect.stringMatching(/^https:/)]}));
    expect(mock.update).toHaveBeenLastCalledWith(expect.objectContaining({data:expect.objectContaining({state:"ready",written:1})}));
  });
  it("keeps unrelated papers out of both stored and generated questions",async()=>{
    const paper=examPatterns.JEE_MAIN.parts[0];
    const selected=selectedCategories({code:"JEE_MAIN",parts:[paper],restrictToSelectedPapers:true});
    expect(selected?.in).toEqual(["Physics","Chemistry","Mathematics"]);
    const job={examId:"ex",day:"2026-12-17",batch:0,failures:0,quantity:5,
      detail:JSON.stringify({field:"topic",focus:"",papers:[paper.code]})} as PaperPreparation;
    const exam={name:"JEE Main",code:"JEE_MAIN",status:"PUBLISHED",configuration:{sections:examPatterns.JEE_MAIN}};
    mock.exam.mockResolvedValueOnce(exam);
    mock.subjects.mockResolvedValueOnce([{subject:{name:"Drawing",code:"DRAWING",id:"drawing"}}]);
    mock.source.mockClear();
    mock.author.mockClear();
    await expect(prepareDiagnosticBatch(job,"lease")).rejects.toThrow("Verified syllabus");
    expect(mock.source).not.toHaveBeenCalled();
    expect(mock.author).not.toHaveBeenCalled();
  });
  it("uses the class-specific syllabus instead of a shared subject for AISSEE",async()=>{
    const job={examId:"ex",day:"2026-12-17",batch:0,failures:0,quantity:1,
      detail:JSON.stringify({field:"topic",focus:"",papers:["CLASS_IX"]})} as PaperPreparation;
    mock.exam.mockResolvedValueOnce({name:"AISSEE",code:"AISSEE",status:"PUBLISHED"});
    mock.subjects.mockResolvedValueOnce([{subject:{name:"Entrance",id:"exam",code:"PRACTICE_AISSEE"}}]);
    mock.read.mockResolvedValueOnce([]);
    mock.author.mockResolvedValueOnce([{text:"Class IX question",choices:[0],options:["a","b","c","d"],difficulty:"EASY",explanation:"Reviewed."}]);
    mock.novelty.mockImplementation(async q=>q);
    mock.source.mockClear();
    await prepareDiagnosticBatch(job,"lease");
    expect(mock.source).not.toHaveBeenCalled();
    expect(mock.author).toHaveBeenLastCalledWith(expect.objectContaining({syllabus:expect.stringContaining("Class IX")}));
  });
  it("isolates shared question sets by the chosen papers, regardless of selection order",async()=>{
    mock.read.mockResolvedValue([]);
    mock.schedule.mockClear();
    const fill=(papers:string[])=>supplement(db,"ex","2026-12-17","","topic",[],[],5,true,papers);
    await fill(["A","B"]);
    await fill(["B","A"]);
    await fill(["C"]);
    const [a,b,c]=mock.schedule.mock.calls.map(call=>call[0].data[0]);
    expect(a.id).toEqual(b.id);
    expect(a.id).not.toEqual(c.id);
    expect(JSON.parse(a.detail).papers).toEqual(["A","B"]);
  });
});
