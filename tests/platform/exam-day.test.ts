import { describe, expect, it, vi } from "vitest";
import { explanationGuidance, isCheckInDue } from "@/shared/exam-day";
import { writeDailyBatch } from "@/server/ai/daily-questions";
import { generateStructured } from "@/server/ai/providers";
vi.mock("@/server/db",()=>({prisma:{}}));
vi.mock("@/server/ai/providers",()=>({claudeReviewSchema:()=>({}),generateStructured:vi.fn()}));

describe("personal exam reflections",()=>{
  const now=new Date("2026-12-15T18:30:00Z"), today="2026-12-16";
  it("uses the local exam day, including a missed login and the selected reminder",()=>{
    expect(isCheckInDue(today,today,now)).toBe(true);
    expect(isCheckInDue("2026-12-10",today,now)).toBe(false);
    expect(isCheckInDue(today,"2026-12-18",new Date("2026-12-18"))).toBe(true);
    expect(isCheckInDue(today,today,now,undefined,now)).toBe(false);
    expect(isCheckInDue("2026-12-17",today,now)).toBe(false);
    const saved={completedAt:null,remindAfter:null,remindOn:null};
    expect(isCheckInDue(today,today,now,{...saved,remindOn:new Date("2026-12-17")})).toBe(false);
    expect(isCheckInDue(today,today,now,{...saved,remindOn:new Date(today)})).toBe(true);
    expect(isCheckInDue(today,today,now,{...saved,remindAfter:new Date(+now+1)})).toBe(false);
    expect(isCheckInDue(today,today,now,{...saved,remindAfter:now})).toBe(true);
    expect(isCheckInDue("2026-12-10",today,now,{...saved,remindAfter:now},new Date(+now-1))).toBe(true);
    expect(isCheckInDue("2026-12-10",today,now,{...saved,remindAfter:new Date(+now-1)},now)).toBe(false);
    expect(isCheckInDue(today,today,now,{...saved,completedAt:now})).toBe(false);
  });

  it.each(["private-exam","ranking"])("passes only appropriate guidance to the author and independent reviewer for %s",async examId=>{
    const teaching=explanationGuidance("More worked examples",{kind:"returning",rank:3792,experience:"It was difficult",feedback:"private comment"});
    expect(teaching).toMatch(/intermediate steps/);
    expect(teaching).toMatch(/first step/);
    expect(explanationGuidance(null,{kind:"first"})).toMatch(/concept/);
    expect(explanationGuidance(null,null)).toBeUndefined();
    const draft={text:"What is twelve divided by three?",options:["1","2","3","4"],numeric:null,choices:[3],explanation:"Twelve divided by three equals four.",difficulty:"EASY",diagram:null};
    const generate=vi.mocked(generateStructured);
    generate.mockReset();
    generate.mockResolvedValueOnce({ok:true,provider:"openai",data:{questions:[draft]}} as Awaited<ReturnType<typeof generateStructured>>);
    generate.mockResolvedValueOnce({ok:true,provider:"anthropic",data:{answers:[{id:0,clear:true,choices:[3],numeric:null,explanation:"Three groups of four make twelve."}]}} as Awaited<ReturnType<typeof generateStructured>>);
    const rows=await writeDailyBatch({examId,exam:examId,section:"Math",topic:"Division",syllabus:"Basic arithmetic",references:[],recent:[],previous:[],kind:"SINGLE_CHOICE",count:1,teaching});
    expect(rows[0]?.explanation).toContain("groups of four");
    expect(generate.mock.calls[1][0].role).toBe("review");
    for(const [request] of generate.mock.calls){
      const data=JSON.parse(request.prompt);
      expect(data.teaching).toBe(examId==="ranking" ? undefined : teaching);
      expect(request.prompt).not.toMatch(/3792|private comment/);
    }
  });
});

describe("official question types",()=>{
  const input = {examId:"practice",exam:"Test",section:"Maths",topic:"Arithmetic",syllabus:"Arithmetic",references:[],previous:[],recent:[]};
  const draft = {text:"Select all divisors of 12.",options:["2","3","5","7"],numeric:null,choices:[0,1],explanation:"Both 2 and 3 divide 12.",difficulty:"EASY",diagram:null};
  const generate=vi.mocked(generateStructured);
  it("accepts independently verified multiple selections, rejects repeated indices",async()=>{
    generate.mockReset();
    generate.mockResolvedValueOnce({ok:true,provider:"openai",data:{questions:[draft,{...draft,choices:[1,1]}]}} as Awaited<ReturnType<typeof generateStructured>>);
    generate.mockResolvedValueOnce({ok:true,provider:"anthropic",data:{answers:[{id:0,clear:true,choices:[1,0],numeric:null,explanation:draft.explanation}]}} as Awaited<ReturnType<typeof generateStructured>>);
    const rows=await writeDailyBatch({...input,kind:"MULTIPLE_CHOICE",count:2});
    expect(rows).toHaveLength(1);
    expect(rows[0].choices).toEqual([0,1]);
  });
  it("rejects a numerical passage when the two prompts do not share a stem",async()=>{
    generate.mockReset();
    const questions=["First","Second"].map(name=>({...draft,choices:[],options:[],numeric:"2",
      text:name+" example of an unrelated numerical passage.\\n\\nWhat is its length?"}));
    generate.mockResolvedValueOnce({ok:true,provider:"openai",data:{questions}} as Awaited<ReturnType<typeof generateStructured>>);
    await expect(writeDailyBatch({...input,kind:"NUMERICAL",count:2,sharedStem:true})).rejects.toThrow(/shared numerical passage/);
    expect(generate).toHaveBeenCalledTimes(1);
  });
});
