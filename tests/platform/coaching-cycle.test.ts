import {describe,it,expect,vi} from "vitest";
import {phaseFor,nextRecall,priorities,difficulty,trainingBlocks} from "@/shared/coaching-cycle";
import {audioCategories,recordingCategory} from "@/shared/audio-categories";
import {quests,questFor} from "@/shared/audio-quests";
import {freshItem,programme,type Plan} from "@/server/platform/coaching-programme";
vi.mock("@/server/platform/learning-check",()=>({itemsOf:(q:{items:unknown[]})=>q.items,eligibleQuestionFilter:()=>({active:true}),selectedCategories:()=>({in:["class-6"]})}));
vi.mock("@/server/platform/discovery",()=>({memberTier:vi.fn()}));
vi.mock("@/server/platform/candidate",()=>({partForSlot:()=>({verified:true,durationMinutes:90})}));
vi.mock("@/server/question/authoring",()=>({approvedInventory:()=>new Set(["same","new","ambiguous"])}));
const miss={key:"math-ratio",subject:"Math",topic:"Ratios",sourceId:"q1",at:Date.parse("2026-12-20"),skipped:false,explanation:"Scale both sides",stem:"First question"};
const intervals=[1,3,7,14,30];
const first={concept:miss.key,sourceId:miss.sourceId,issuedAt:new Date(miss.at+10),stage:0,correct:true,dueDay:"2026-12-21",submittedAt:new Date(miss.at+50)};
describe("mistake correction and delayed recall",()=>{
  it("separates immediate success from retention, reopens on a later miss and prioritises overdue work",()=>{
    const before=priorities([miss],[first],"2026-12-20")[0];
    expect(before).toMatchObject({stage:1,ready:false,status:"Immediate check passed"});
    const due=priorities([miss,{...miss,key:"other",at:miss.at+100}],[first],"2026-12-21");
    expect(due[0]).toMatchObject({key:miss.key,stage:1,ready:true});
    const later={...first,stage:1,submittedAt:new Date("2026-12-21"),dueDay:"2026-12-23"};
    expect(priorities([miss],[later,first],"2026-12-21")[0]).toMatchObject({stage:2,status:"Delayed recall passed",ready:false});
    expect(priorities([miss],[{...later,correct:false,dueDay:"2026-12-22"},first],"2026-12-22")[0]).toMatchObject({stage:0,status:"Further practice needed",ready:true});
    expect(priorities([miss,{...miss,at:miss.at+200}],[first],"2026-12-20")[0]).toMatchObject({misses:2,ready:true,stage:0});
  });
  it("schedules day 1, 3, 7, 14 and 30 from a successful correction and restarts after failure",()=>{
    let day="2026-12-20";
    expect(intervals.map((_,i)=>day=nextRecall(day,i,true,intervals)!)).toEqual(["2026-12-21","2026-12-23","2026-12-27","2027-01-03","2027-01-19"]);
    expect(nextRecall(day,5,true,intervals)).toBeNull();
    expect(nextRecall(day,5,false,intervals)).toBe("2027-01-20");
  });
  it("adapts to demonstrated results and respects the available time and final day",()=>{
    expect(difficulty("BEGINNER",Array(5).fill(true))).toBe("INTERMEDIATE");
    expect(difficulty("ADVANCED",[false,false,false])).toBe("INTERMEDIATE");
    expect(difficulty("BEGINNER",[])).toBe("BEGINNER");
    expect([0,7,15,30,60,90,91].map(d=>phaseFor(d)[0])).toEqual([1,7,15,30,60,90,null]);
    const limited=trainingBlocks(140,1,true,true,90,"Ratios");
    expect(limited.reduce((s,b)=>s+b.minutes,0)).toBeLessThanOrEqual(20);
    expect(limited.some(b=>b.title.includes("Timed"))).toBe(false);
    expect(trainingBlocks(120,25,true,true,90,"Ratios").map(b=>b.href)).toContain("/app/training");
    const dream={date:"2027-01-01",target:{dailyMinutes:90}} as Plan["dream"];
    const profile={topics:priorities([miss],[],"2026-12-20"),diagnosed:true} as Plan["profile"];
    expect(programme("2026-12-20",dream,profile,10).blocks).toEqual([{title:"Review and retest Ratios",minutes:10,href:"#correction"}]);
    expect(programme("2026-12-20",dream,{...profile,preference:{minutes:20,resumeDay:"2026-12-21"} as NonNullable<Plan["profile"]["preference"]>},10).blocks).toHaveLength(0);
  });
  it("requires an unseen, approved item for the chosen exam, paper and same named concept",async()=>{
    const state={dream:{exam:{id:"exam"},target:{}},profile:{stage:"BEGINNER"}} as Plan;
    const q={subject:{name:"Math"},topic:{title:"Ratios"},explanation:"Solution",difficulty:"EASY",options:[{text:"2",isCorrect:true},{text:"4",isCorrect:false}]};
    const fresh={...q,id:"new",text:"Equivalent question"};
    const pool=[{...q,id:"same",text:"First QUESTION!"},{...q,id:"unapproved",text:"Not reviewed"},{...q,id:"ambiguous",text:"Broken",options:q.options.map(o=>({...o,isCorrect:true}))}];
    const findMany=vi.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([{text:miss.stem}]).mockResolvedValueOnce([...pool,fresh]).mockResolvedValueOnce([]).mockResolvedValueOnce([{text:miss.stem}]).mockResolvedValueOnce(pool);
    const db={question:{findMany},learningCheck:{findMany:async()=>[{items:[{id:"used"}]}]},coachingDrill:{findMany:async()=>[{questionId:"seen"}]},dailyExam:{findMany:async()=>[{questionIds:["assigned"]}]}} as unknown as Parameters<typeof freshItem>[0];
    expect(await freshItem(db,"student",state,miss)).toMatchObject({id:"new",topic:"Ratios",key:0});
    expect(findMany.mock.calls[2][0].where).toMatchObject({exams:{some:{examId:"exam",category:{in:["class-6"]}}},subject:{name:"Math"},id:{notIn:["q1","used","seen","assigned"]},OR:[{topic:{title:"Ratios"}},{topicId:null,syllabusRef:"Ratios"}]});
    expect(await freshItem(db,"student",state,miss)).toBeNull();
  });
});
it("keeps the 12 audio categories separate from all 120 ordered quests",()=>{
  expect(audioCategories).toHaveLength(12);
  expect(new Set(Object.values(quests).flat()).size).toBe(120);
  for(const [slug,title] of audioCategories){
    expect(quests[slug]).toHaveLength(10);
    expect(recordingCategory(title)).toBe(slug);
    expect(quests[slug].every(q=>questFor(title,q))).toBe(true);
    expect(questFor(title,title)).toBe(false);
  }
  expect(quests.focus[0]).toBe("The Art of Deep Focus");
  expect(quests.growth.at(-1)).toBe("Designing Your TopRank Journey");
  expect(questFor("Focus & Concentration",quests.growth[0])).toBe(false);
});
