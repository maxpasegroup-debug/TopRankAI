import { describe, expect, it, vi } from "vitest";
import { missingAssessmentPaper, prepare, type Discovery } from "@/server/platform/discovery";
import { teachingPreferences, focusFirst, prioritise, coachingRequest, insightSchema } from "@/server/platform/coaching";
import { profileOf } from "@/shared/discovery";
import { creditQuote, defaultPolicy, type Run, weights } from "@/shared/discovery";
import { adapt, brainRound, recommend } from "@/server/platform/discovery-rules";
import { analyse, preparationIndex } from "@/server/platform/discovery-report";
import type { CheckItem } from "@/server/platform/learning-check";
vi.mock("@/server/db",()=>({prisma:{}}));
vi.mock("server-only",()=>({}));

it("asks for the missing class before selecting or generating AISSEE questions on every plan",async()=>{
  const dream={code:"AISSEE",target:{parts:[]}};
  for(const tier of ["free","standard","pro"]){
    const state={dream,tier,next:{activity:"initial"}} as unknown as Discovery;
    expect(missingAssessmentPaper(state.dream)).toBe(true);
    expect(await prepare({} as Parameters<typeof prepare>[0],state,true)).toMatchObject({availability:"selection",items:[],pending:false});
  }
  for(const code of ["CLASS_VI","CLASS_IX"]){
    expect(missingAssessmentPaper({code:"AISSEE",target:{parts:[{code}]}} as Discovery["dream"])).toBe(false);
  }
});

const question=(id:string,difficulty:CheckItem["difficulty"],topic=id):CheckItem=>({
  id,difficulty,subject:"Science",topic,stem:id,options:["a","b"],key:0,explanation:"Test",
});
const run:Run={tier:"standard",target:5,cost:0,seconds:60,times:[20,30,25],activity:"initial",adaptive:true,anchors:["1","2","3"],version:1};
describe("EVA coaching",()=>{
  const profile = profileOf({completed:"2026-01-10",answers:{time:"Under 30 minutes",format:"Worked examples",education:"Graduate",busy:"Mornings"},
    exams:{LIC:{answers:{confidence:"Finding my feet",support:"A small win"}},ICAR:{answers:{confidence:"Very confident",score:"80% or more"}}}});
  const state={scope:"LIC",tier:"standard",profile,rules:defaultPolicy,completed:[],attempted:[],papers:[],subjects:[],
    dream:{exam:{name:"LIC"},priorAttempt:{kind:"returning",rank:4404}},today:"2026-12-12"} as unknown as Discovery;
  it("keeps the scope, omits identifying and unnecessary answers and respects a skipped answer",()=>{
    const request=coachingRequest(state)!;
    expect(request.prompt).toMatch(/Scaffold/);
    expect(request.prompt).toMatch(/worked example/);
    expect(request.prompt).not.toMatch(/4404|ICAR|Very confident|Graduate|Mornings|80% or more/);
    expect(teachingPreferences(profile,"ICAR",null).coaching).toMatch(/distractors/);
    expect(teachingPreferences(profile,"OTHER",null).coaching).not.toMatch(/Scaffold|distractors/);
    const next=coachingRequest({...state,profile:{...profile,answers:{}}})!;
    expect(next.fingerprint).not.toEqual(request.fingerprint);
    expect(next.prompt).not.toMatch(/Under 30/);
  });
  it("respects subscriptions and the admin switch, and ignores stale coaching",()=>{
    expect(coachingRequest({...state,tier:"free"})).toBeNull();
    expect(coachingRequest({...state,rules:{...defaultPolicy,standardModel:"Rules only"}})).toBeNull();
    const saved={fingerprint:coachingRequest(state)!.fingerprint,requested:1,priority:"review"};
    const withAdvice={...state,profile:{...profile,coaching:{LIC:saved}}};
    expect(coachingRequest(withAdvice)?.cached).toEqual(saved);
    expect(coachingRequest({...withAdvice,tier:"pro"})?.cached).toBeUndefined();
    expect(prioritise(["set","review"],saved)).toEqual(["review","set"]);
    expect(prioritise(["set"],saved)).toEqual(["set"]);
  });
  it("rejects fabricated fields and exercise references",()=>{
    const schema=insightSchema(2);
    const response={insight:"Try one example before a timed round.",priority:1};
    expect(schema.safeParse(response).success).toBe(true);
    expect(schema.safeParse({...response,score:100}).success).toBe(false);
    expect(schema.safeParse({...response,priority:2}).success).toBe(false);
  });
  it("prioritises a gap only inside the chosen exam section and preserves other topics",()=>{
    const topics=["Fractions","Ratios","Area"].map(title=>({title}));
    expect(focusFirst(topics,1,"fractions")).toEqual(topics);
    expect(focusFirst(topics,1,"Outside")).toEqual([topics[1],topics[2],topics[0]]);
    expect(focusFirst([],1,"Outside")).toEqual([]);
  });
});

describe("Assessment rules",()=>{
  it("keeps the anchors in order and chooses a harder item after three strong answers",()=>{
    const items=[question("1","MEDIUM"),question("2","MEDIUM"),question("3","MEDIUM"),question("4","EASY"),question("5","HARD")];
    adapt(items,[0,0],run);
    expect(items.map(i=>i.id)).toEqual(["1","2","3","4","5"]);
    adapt(items,[0,0,0],run);
    expect(items.map(i=>i.id)).toEqual(["1","2","3","5","4"]);
  });
  it("checks the same idea at an easier difficulty after a quick miss",()=>{
    const items=[question("1","MEDIUM"),question("2","MEDIUM"),question("3","MEDIUM"),question("4","HARD"),question("5","EASY","3")];
    adapt(items,[0,0,1],{...run,times:[42,45,6]});
    expect(items[3].id).toBe("5");
    expect(analyse(items.slice(0,3),[0,-1,1],{...run,times:[100,3,5]})).toMatchObject({accuracy:50,slow:1,fast:1,skipped:1});
  });
  it("uses five reproducible activities with valid unique answers and varies the next challenge",()=>{
    for(let i=0;i<120;i++) {
      const items=brainRound(i,!!(i%2));
      expect(items).toHaveLength(5);
      for(const q of items) {
        expect(q.key).toBeGreaterThanOrEqual(0);
        expect(new Set(q.options).size).toBe(q.options.length);
      }
    }
    expect(brainRound(5,false)).toEqual(brainRound(5,false));
    expect(brainRound(5,false)).not.toEqual(brainRound(6,false));
  });
  it("requires every academic dimension and ignores nonacademic inputs",()=>{
    const data={knowledge:90,accuracy:80,retention:70,speed:60,mocks:50,revision:40,consistency:30,brain:100,paid:true};
    expect(preparationIndex(data,weights)).toBe(71);
    expect(preparationIndex({...data,retention:null},weights)).toBeNull();
    data.brain=0;data.paid=false;
    expect(preparationIndex(data,weights)).toBe(71);
  });
  it("includes all scheduled assessments even with optional report charges enabled",()=>{
    const paid={...defaultPolicy,enabled:true};
    expect(creditQuote(defaultPolicy,"standard","weekly")).toBe(0);
    expect(creditQuote(paid,"free","initial")).toBe(0);
    expect(creditQuote(paid,"standard","monthly")).toBe(0);
    expect(creditQuote(paid,"pro","monthly")).toBe(0);
    expect(creditQuote(paid,"pro","additional")).toBe(0);
  });
  it("prefers review, retention and final dates over duplicate mini assessments",()=>{
    const first={activity:"initial" as const,day:"2026-01-01"};
    const base={history:[first],today:"2026-01-02",other:false,papers:[],rules:defaultPolicy};
    expect(recommend(base)).toMatchObject({day:"2026-01-08",activity:"weekly"});
    expect(recommend({...base,history:[{...first,reviewed:first.day,focus:"Rates"}]}).activity).toBe("correction");
    expect(recommend({...base,today:"2026-01-15"}).activity).toBe("retention");
    expect(recommend({...base,today:"2026-02-05"}).activity).toBe("monthly");
    expect(recommend({...base,today:"2026-04-25"}).activity).toBe("advanced");
    expect(recommend({...base,target:"2026-01-08"}).activity).toBe("final");
    expect(recommend({...base,papers:[{day:"2026-01-06",accuracy:30}]}).day).toBe("2026-01-13");
  });
});
