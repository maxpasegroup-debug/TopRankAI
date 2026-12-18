import { afterEach, describe, expect, it, vi } from "vitest";
import { bankFingerprint, agrees, type BankItem } from "@/server/question/bank-check";
import { approvedInventory } from "@/server/question/authoring";
import { scheduledInventory } from "@/server/platform/eva-inventory";
import { includedChat, inventoryOnly, meteredOperation, evaRevision } from "@/server/ai/eva-policy";
import type { CandidateExam } from "@/server/platform/candidate";
import type { PatternPart } from "@/server/platform/patterns";
import type { Prisma } from "@/generated/prisma/client";

vi.mock("@/server/db",()=>({prisma:{}}));
const item = {
  id:"question", approvedAt:new Date(), text:"Which one is a prime?", type:"SINGLE_CHOICE",
  status:"PUBLISHED", active:true, sourceType:"AI_GENERATED", reviewStatus:"REVIEWED", syllabusRef:"Primes",
  explanation:"Only two has exactly two factors.", difficulty:"EASY", language:"English",
  options:["2","4","6","8"].map((text,order)=>({code:"ABCD"[order],text,order,isCorrect:!order,active:true})),
  subject:{code:"MATH",name:"Math",status:"PUBLISHED",active:true},
  exams:[{examId:"exam",exam:{code:"T",name:"Test"},category:"Math",marks:1,negativeMarks:0,status:"PUBLISHED",active:true}],
} as unknown as BankItem;
function fixture(changed=false, blocked=false) {
  const check={fingerprint:bankFingerprint(item)};
  return {
    question:{findMany:vi.fn(async ({where})=>where.approvedById ? [] : where.bankCheck ?
      [{...item,text:changed?"Updated":item.text,bankCheck:check}] : [item])},
    contentEditorialRecord:{findMany:async()=>[]},
    contentSource:{findMany:async()=>blocked?[{entityId:item.id}]:[]},
    dailyExam:{findMany:async()=>[]}, coachingDrill:{findMany:async()=>[]}, paperPreparation:{findMany:async()=>[]},
  } as unknown as Prisma.TransactionClient;
}
afterEach(()=>vi.unstubAllEnvs());
describe("Content-bound question bank",()=>{
  it("includes the answer, choices, scope and exact marking rules",()=>{
    expect(bankFingerprint(item)).toMatch(/^[a-f0-9]{64}$/);
    for(const patch of [{text:"New"},{explanation:"Another"}, {options:[...item.options].reverse()},
      {exams:[{...item.exams[0],category:"Science"}]}, {exams:[{...item.exams[0],negativeMarks:1}]}])
      expect(bankFingerprint({...item,...patch} as BankItem)).not.toEqual(bankFingerprint(item));
    for(const patch of [{active:false},{figureAlt:"graph"},{approvedAt:null},{sourceType:"SEED"},
      {options:[...item.options,item.options[1]]},{options:item.options.map(q=>({...q,isCorrect:false}))}])
      expect(bankFingerprint({...item,...patch} as BankItem)).toBeNull();
  });
  it("holds unclear, wrong, malformed and incomplete answers",()=>{
    const answer={choices:[0],clear:true,numeric:null};
    expect(agrees(item,answer)).toBe(true);
    for(const change of [{clear:false},{choices:[1]},{choices:[0,0]},{numeric:"2"}])
      expect(agrees(item,{...answer,...change})).toBe(false);
    const numeric={...item,type:"NUMERICAL",numericalAnswer:"0",options:[]} as BankItem;
    expect(agrees(numeric,{choices:[],numeric:"0.00",clear:true})).toBe(true);
    expect(agrees(numeric,{choices:[],numeric:"",clear:true})).toBe(false);
  });
  it("keeps staff and licensing rules and blocks expired content",async()=>{
    vi.stubEnv("EVA_INCLUDED_CHAT","true");
    expect((await approvedInventory(fixture(),[item.id])).size).toBe(0);
    vi.stubEnv("EVA_INCLUDED_CHAT","verified");
    expect((await approvedInventory(fixture(),[item.id])).size).toBe(1);
    for(const tx of [fixture(true),fixture(false,true)]) expect((await approvedInventory(tx,[item.id])).size).toBe(0);
  });
  it("quotes only full matches and returns the exact shortfall by section and type",async()=>{
    vi.stubEnv("EVA_INCLUDED_CHAT","verified");
    const ask=(n:number)=>scheduledInventory(fixture(),"student",{level:"BEGINNER"} as CandidateExam,
      {totalQuestions:n,sections:[{name:"Math",subjectCode:"MATH",marksPerQuestion:1,negativeMarks:0,mcqCount:n}]} as PatternPart,new Date(),[]);
    expect(await ask(1)).toMatchObject({reviewed:true,cost:3,ids:[item.id]});
    const partial=await ask(2);
    expect(partial).toMatchObject({reviewed:false,cost:3});
    expect(partial.counts.get("0/SINGLE_CHOICE")).toBe(1);
    vi.stubEnv("EVA_INCLUDED_CHAT","true");
    await expect(ask(2)).rejects.toThrow(/independently reviewed/);
  });
  it("preserves the free registration allowance for a full-length paper",async()=>{
    vi.stubEnv("EVA_INCLUDED_CHAT","verified");
    const records=Array.from({length:180},(_,i)=>({...item,id:String(i),text:"Prime example "+i}));
    const tx=fixture();
    tx.question.findMany=vi.fn(async ({where}:{where:{approvedById?:unknown;bankCheck?:unknown}})=>where.approvedById ? [] : where.bankCheck ?
      records.map(q=>({...q,bankCheck:{fingerprint:bankFingerprint(q)}})): records) as unknown as typeof tx.question.findMany;
    const quote=(monthlyUntil:Date|null)=>scheduledInventory(tx,"student",{level:"BEGINNER",monthlyUntil} as CandidateExam,
      {totalQuestions:180,sections:[{name:"Math",subjectCode:"MATH",marksPerQuestion:1,negativeMarks:0,mcqCount:180}]} as PatternPart,new Date(),[]);
    expect(await quote(null)).toMatchObject({reviewed:true,cost:10});
    expect(await quote(new Date(Date.now()+60000))).toMatchObject({reviewed:true,cost:15});
  });
  it("enables bounded training and assessments without disabling the existing workers",()=>{
    vi.stubEnv("EVA_INCLUDED_CHAT","verified");
    expect(includedChat() && evaRevision() && !inventoryOnly()).toBe(true);
    for(const op of ["study_notes","study_plan","eva_support_reply","assessment_coaching","assessment_strategy"])
      expect(meteredOperation(op)).toBe(true);
    expect(meteredOperation("daily_exam_questions")).toBe(false);
  });
});
