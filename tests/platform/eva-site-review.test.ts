import { beforeEach, describe, expect, it, vi } from "vitest";
import { countLearner, reviewPrompt, reviewWindow, validateIdeas, type Summary } from "@/server/admin/eva-review";
import { runSiteReview } from "@/server/admin/eva-review-worker";
import { collectPatterns } from "@/server/admin/eva-observations";

const mocks=vi.hoisted(()=>({
  get:vi.fn(),history:vi.fn(),create:vi.fn(),update:vi.fn(),students:vi.fn(),generate:vi.fn(),policy:vi.fn(),
}));
vi.mock("@/server/db",()=>({prisma:{
  user:{findMany:mocks.students},
  evaSiteReview:{findUnique:mocks.get,findMany:mocks.history,createMany:mocks.create,updateMany:mocks.update},
}}));
vi.mock("@/server/ai/providers",()=>({generateStructured:mocks.generate,claudeReviewSchema:()=>({})}));
vi.mock("@/server/ai/eva-spend",()=>({BudgetError:class extends Error{},currentPolicy:mocks.policy}));
const now=new Date("2026-12-17T18:31:00Z");
const idea={signal:"pacing",title:"Try a midpoint time check",change:"Show how many questions remain when half the paper time is left.",measure:"Compare the share of unanswered questions."};
const student={
  id:"private-student-key",email:"private@example.test",examAttempts:[{correctCount:6,incorrectCount:4,unansweredCount:5}],
  candidateExamTargets:[],practiceAttempts:[],learningChecks:[],dailyGoals:[],_count:{},
};

beforeEach(()=>{
  vi.resetAllMocks();
  mocks.update.mockResolvedValue({count:1});
  mocks.history.mockResolvedValue([]);
  mocks.students.mockResolvedValue([student]);
  mocks.policy.mockResolvedValue({routing:"adaptive",shared:500});
  mocks.generate.mockResolvedValue({ok:true,data:{suggestions:[idea]}});
});
describe("EVA product suggestions",()=>{
  it("rolls over at midnight in India and includes seven complete days",()=>{
    const times=reviewWindow(now);
    expect(times.day).toBe("2026-12-18");
    expect(times.from.toISOString()).toBe("2026-12-10T18:30:00.000Z");
    expect(times.end.toISOString()).toBe("2026-12-17T18:30:00.000Z");
    expect(reviewWindow(new Date("2026-12-17T18:29:59Z")).day).toBe("2026-12-17");
  });
  it("checks each learner once even with several attempts and multiple batches",async()=>{
    const first=Array.from({length:100},(_,i)=>({...student,id:"id"+i,examAttempts:[...student.examAttempts,...student.examAttempts]}));
    mocks.students.mockResolvedValueOnce(first);
    const summary=await collectPatterns(reviewWindow(now));
    expect(mocks.students.mock.calls[0][0].where).toMatchObject({status:"ACTIVE",role:{in:["STUDENT","CANDIDATE"]}});
    expect(mocks.students.mock.calls[1][0].where.id).toEqual({gt:"id99"});
    expect(summary).toMatchObject({students:101,active:101});
    expect(summary.patterns).toContainEqual({signal:"pacing",count:101});
    expect(summary.patterns).toContainEqual({signal:"practice",count:101});
    expect(JSON.stringify(summary)).not.toContain("private");
    expect(reviewPrompt(summary,[])).not.toContain("101");
  });
  it("checks upcoming exams independently when a student has several dreams",async()=>{
    mocks.students.mockResolvedValueOnce([{...student,candidateExamTargets:[{examId:"a"},{examId:"b"}],
      examAttempts:[{...student.examAttempts[0],examId:"b"}]}]);
    const summary=await collectPatterns(reviewWindow(now));
    expect(summary.patterns).toContainEqual({signal:"upcoming",count:1});
  });
  it("does not treat missing activity as poor ability",()=>{
    const stats:Summary={students:0,active:0,patterns:[]};
    countLearner(stats,{papers:[],attempts:0,wrong:0,goals:0,done:0,overdue:0,unreviewed:false,unfinished:false,
      nearWithoutPaper:false,retries:0,missed:0,help:0,failures:0,otherStudy:false,previousStudy:false});
    expect(stats).toEqual({students:1,active:0,patterns:[]});
  });
  it("requests a single shared review without private inputs and stores supported ideas",async()=>{
    await runSiteReview(now);
    const request=mocks.generate.mock.calls[0][0];
    expect(request).toMatchObject({operation:"eva_site_review",requestKey:"eva-site-review/2026-12-18",role:"review"});
    expect(request).not.toHaveProperty("userId");
    expect(request.prompt).not.toMatch(/private|@|answers?\s*:/);
    expect(mocks.update.mock.calls.at(-1)![0].data).toMatchObject({status:"READY",suggestions:[idea]});
  });
  it("rejects duplicate or unsupported observations",()=>{
    const data:Summary={students:1,active:1,patterns:[{signal:"pacing",count:1}]};
    expect(()=>validateIdeas({suggestions:[idea,idea]},data)).toThrow();
    expect(()=>validateIdeas({suggestions:[{...idea,signal:"planning"}]},data)).toThrow();
    expect(validateIdeas({suggestions:[]},data)).toEqual([]);
  });
  it("skips a completed day and respects another worker's claim",async()=>{
    mocks.get.mockResolvedValueOnce({status:"READY",updatedAt:now});
    await runSiteReview(now);
    expect(mocks.update).not.toHaveBeenCalled();
    mocks.update.mockResolvedValueOnce({count:0});
    await runSiteReview(now);
    expect(mocks.students).not.toHaveBeenCalled();
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it("honours pause and shared limits without contacting a provider",async()=>{
    for(const policy of [{routing:"paused",shared:500},{routing:"adaptive",shared:0}]){
      mocks.policy.mockResolvedValueOnce(policy);
      await runSiteReview(now);
      expect(mocks.update.mock.calls.at(-1)![0].data.status).toBe("PAUSED");
    }
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it("separates no evidence, no recommendation and service failures",async()=>{
    mocks.students.mockResolvedValueOnce([]);
    await runSiteReview(now);
    expect(mocks.generate).not.toHaveBeenCalled();
    expect(mocks.update.mock.calls.at(-1)![0].data).toMatchObject({status:"READY",suggestions:[]});
    mocks.generate.mockResolvedValueOnce({ok:true,data:{suggestions:[]}}).mockResolvedValueOnce({ok:false,code:"FAILED"});
    await runSiteReview(now);
    expect(mocks.update.mock.calls.at(-1)![0].data).toMatchObject({status:"READY",suggestions:[]});
    await runSiteReview(now);
    expect(mocks.update.mock.calls.at(-1)![0].data.status).toBe("FAILED");
  });
});
