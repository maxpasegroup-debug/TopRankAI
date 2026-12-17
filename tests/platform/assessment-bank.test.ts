import {describe,expect,it,vi} from "vitest";
import type { PaperPreparation,Prisma } from "@/generated/prisma/client";
import type { CheckItem } from "@/server/platform/learning-check";
import { supplement,prepareDiagnosticBatch } from "@/server/platform/assessment-bank";

const mock=vi.hoisted(()=>({
  schedule:vi.fn(),read:vi.fn(),update:vi.fn(),author:vi.fn(),source:vi.fn(),novelty:vi.fn(),
}));
vi.mock("@/server/db",()=>({prisma:{
  exam:{findFirstOrThrow:async()=>({name:"Example",code:"EX"})},
  syllabusTopic:{findMany:async()=>[]},
  examSubject:{findMany:async()=>[{subject:{name:"Algebra",id:"math"}}]},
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
});
