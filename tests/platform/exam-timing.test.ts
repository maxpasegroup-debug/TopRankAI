import { describe, it, expect, vi } from "vitest";
import { activeBlock, mergeBlock } from "@/server/platform/paper-clock";
import { directoryDefaultParts, examPattern, findExamPart, matchesOfficialPaper, supportsFullPaper } from "@/server/platform/patterns";
import { selectedPapers, validPaperCodes } from "@/shared/paper-choices";
import { directoryRecords } from "@/data/exam-directory";

describe("authority-specific papers",()=>{
  it("shares verified formats across catalogue, saved targets and AI preparation",()=>{
    for(const exam of directoryRecords) {
      for(const part of directoryDefaultParts(exam.code)) {
        expect(supportsFullPaper(part,exam.code),exam.code+" "+part.code).toBe(true);
        expect(findExamPart(examPattern(exam.code,null),part.code)).toEqual(part);
        expect(findExamPart(examPattern(exam.code,null),"WRONG_STAGE")).toBeNull();
      }
    }
  });
  it("uses the published 2026 engineering paper distributions and penalties",()=>{
    const gate = examPattern("GATE_CS",null)!.parts[0];
    expect(supportsFullPaper(gate,"GATE_CS")).toBe(true);
    expect(gate.sections.reduce((n,s)=>n+(s.multiCount??0),0)).toBe(24);
    expect(gate.sections.reduce((n,s)=>n+(s.numericalCount??0),0)).toBe(13);
    expect(gate.sections.filter(s=>s.subjectCode==="ENGINEERING_MATHEMATICS").reduce((n,s)=>n+s.totalMarks!,0)).toBe(13);
    for (const section of gate.sections) {
      expect(section.negativeMarks).toBe(section.mcqCount ? section.marksPerQuestion/3 : 0);
    }
    const advanced = examPattern("JEE_ADVANCED",null)!.parts;
    expect(advanced.map(p=>p.totalQuestions)).toEqual([48,54]);
    expect(advanced.every(p=>supportsFullPaper(p,"JEE_ADVANCED"))).toBe(true);
    expect(advanced[1].sections.filter(s=>s.sharedStem)).toHaveLength(6);
    expect(advanced[0].sections.filter(s=>s.partialCredit)).toHaveLength(3);
  });
  it("matches both NORCET stages and refuses incomplete sectional clocks",()=>{
    const [first,main]=directoryDefaultParts("AIIMS_NORCET");
    expect(first.sections.map(s=>s.questionCount)).toEqual([20,80]);
    expect(first.sections[1].negativeMarks).toBe(1/3);
    expect(main.totalQuestions).toBe(160);
    expect(main.blocks).toEqual(Array(4).fill({minutes:45,questions:40}));
    expect(supportsFullPaper({...first,blocks:first.blocks!.slice(1)})).toBe(false);
    const snapshot={formatVersion:2,mode:"FULL_MOCK",officialMarks:100,partCode:first.code,
      blocks:Array(5).fill({minutes:18,questions:20}),
      sectionCoverage:first.sections.map(s=>({name:s.name,selected:s.questionCount}))};
    const paper={durationMinutes:90,questionIds:Array(100).fill("q"),configSnapshot:snapshot};
    expect(matchesOfficialPaper(paper,first,"AIIMS_NORCET")).toBe(true);
    expect(matchesOfficialPaper({...paper,configSnapshot:{...snapshot,blocks:[]}},first,"AIIMS_NORCET")).toBe(false);
  });
  it("uses the attempt deadline across refreshes and preserves closed answers",()=>{
    const [stage]=directoryDefaultParts("AIIMS_NORCET");
    const paper={durationMinutes:90,questionIds:Array.from({length:100},(_,i)=>String(i)),configSnapshot:stage};
    const deadline=new Date(90*60000);
    expect(activeBlock(paper,deadline,18*60000-1)?.number).toBe(1);
    const second=activeBlock(paper,deadline,18*60000);
    expect(second).toMatchObject({number:2,start:20,next:40,end:36*60000,final:false});
    const old={questionId:"0"}, answer={questionId:"20"};
    expect(mergeBlock(second,[old],[answer])).toEqual([old,answer]);
    expect(mergeBlock(second,[old],[old])).toBeNull();
    expect(mergeBlock(second,[old],[{questionId:"40"}])).toBeNull();
    expect(activeBlock(paper,deadline,+deadline-1)?.final).toBe(true);
  });
  it("requires an explicit class or discipline and uses its own marks",()=>{
    const cuet = directoryDefaultParts("CUET");
    expect(new Set(cuet.map(p=>p.code)).size).toBe(37);
    expect(validPaperCodes("CUET",cuet,{partCodes:cuet.slice(0,6).map(p=>p.code)})).toBeNull();
    expect(cuet.find(p=>p.code==="TEST_322")?.name).toContain("Physics");
    const tech = findExamPart(examPattern("NIFT_ENTRANCE",null),"BFTECH")!;
    expect(supportsFullPaper(tech)).toBe(true);
    expect(tech.blocks).toEqual([{questions:100,minutes:120},{questions:50,minutes:60}]);
    const net = directoryDefaultParts("UGC_NET");
    expect(new Set(net.map(part => part.code)).size).toBe(87);
    expect(selectedPapers("UGC_NET", net, {partCode:"BOTH_PAPERS"})).toEqual([]);
    const [cs] = selectedPapers("UGC_NET", net, {partCodes:["NET_87"]});
    expect(cs.sections.map(section=>section.questionCount)).toEqual([50,100]);
    expect(cs.sections[1].scope).toContain("Computer Science");
    expect(cs.blocks).toBeUndefined();
    const aissee=directoryDefaultParts("AISSEE");
    expect(selectedPapers("AISSEE",aissee,{})).toEqual([]);
    expect(validPaperCodes("AISSEE",aissee,{partCodes:aissee.map(p=>p.code)})).toBeNull();
    expect(aissee.map(p=>[p.totalQuestions,p.durationMinutes,p.totalMarks])).toEqual([[125,150,300],[150,180,400]]);
    expect(directoryDefaultParts("ICAR_AIEEA_PG")).toHaveLength(20);
    const phd=directoryDefaultParts("ICAR_AICE_PHD");
    expect(phd).toHaveLength(72);
    expect(phd.find(p=>p.name==="Agronomy")?.sections.map(s=>s.questionCount)).toEqual([20,50,50]);
    const [lic]=directoryDefaultParts("LIC_AAO");
    expect(lic.totalQuestions).toBe(100);
    expect(lic.totalMarks).toBe(70);
    expect(lic.sections[2].qualifyingOnly).toBe(true);
    expect(lic.sections.every(s=>s.negativeMarks===0)).toBe(true);
  });
});

const db=vi.hoisted(()=>({
  examConfiguration:{findUnique:vi.fn(),upsert:vi.fn()},
  candidateExamTarget:{findMany:vi.fn(async()=>[{examParts:[],examPart:null}])},
  examSubject:{findMany:vi.fn(async()=>[{subject:{name:"Test",code:"PRACTICE_TEST"}}])},
}));
const generate=vi.hoisted(()=>vi.fn());
vi.mock("@/server/db",()=>({prisma:db}));
vi.mock("@/server/ai/providers",()=>({generateStructured:generate}));
import { discoverPaperFormat } from "@/server/platform/discover-paper-format";

it("checks an official source and independent review before enabling an AI-discovered paper",async()=>{
  const exam={id:"x",code:"TEST",name:"Test",officialUrl:"https://www.example.org"};
  const load=vi.fn(async()=>({text:"Official exam paper. ".repeat(30),hash:"abc"}));
  const candidate=(url:string)=>({ok:true,data:{url,scheme:{url,name:"Test Prelim",totalMarks:30,totalQuestions:30,
    durationMinutes:20,blocks:[{minutes:10,questions:15},{minutes:10,questions:15}],
    sections:[{subjectCode:"PRACTICE_TEST",name:"English",mcqCount:30,numericalCount:0,options:5,
      scope:"Vocabulary and comprehension",marksPerQuestion:1,penaltyRule:"one_third",negativeMarks:0.33}]}}});
  generate.mockResolvedValueOnce(candidate("https://example.org.evil.test/paper"));
  await discoverPaperFormat(exam,load);
  expect(load).not.toHaveBeenCalled();
  for(const confirmed of [false,true]){
    generate.mockResolvedValueOnce(candidate("https://example.org/prelim.pdf")).mockResolvedValueOnce({ok:true,data:{confirmed}});
    await discoverPaperFormat(exam,load);
    expect(db.examConfiguration.upsert).toHaveBeenCalledTimes(confirmed?1:0);
  }
  const part=db.examConfiguration.upsert.mock.calls[0][0].update.sections.parts[0];
  expect(part.sections[0].negativeMarks).toBe(1/3);
  expect(part.blocks).toHaveLength(2);
  expect(generate.mock.calls.at(-1)?.[0].role).toBe("review");
});
