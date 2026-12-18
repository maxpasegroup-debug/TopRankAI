import { beforeEach, describe, expect, it, vi } from "vitest";
import { accuracy, changeInAccuracy, reviewWindow, studentPrompt, validateAdvice } from "@/server/admin/eva-review";
import { evidenceFor, snapshotStudents } from "@/server/admin/eva-observations";
import { runSiteReview } from "@/server/admin/eva-review-worker";

const m=vi.hoisted(()=>({
  day:vi.fn(),create:vi.fn(),update:vi.fn(),list:vi.fn(),save:vi.fn(),purge:vi.fn(),
  claim:vi.fn(),queue:vi.fn(),policy:vi.fn(),generate:vi.fn(),
}));
vi.mock("@/server/db",()=>({prisma:{
  coachingRule:{findUniqueOrThrow:async()=>({observationsFrom:new Date(0),retiredIdeas:[]})},user:{findMany:m.list},evaSiteReview:{findUnique:m.day,createMany:m.create,updateMany:m.update},
  evaStudentReview:{createMany:m.save,deleteMany:m.purge,findMany:m.queue,updateMany:m.claim},
}}));
vi.mock("@/server/ai/providers",()=>({generateStructured:m.generate,claudeReviewSchema:()=>({})}));
vi.mock("@/server/ai/eva-spend",()=>({BudgetError:class extends Error{},currentPolicy:m.policy}));

const now=new Date("2026-12-17T18:31:00Z");
const window=reviewWindow(now);
const paper={examId:"one",submittedAt:new Date("2026-12-16T05:00Z"),correctCount:6,incorrectCount:4,
  unansweredCount:5,timeTakenSeconds:100,topicBreakdown:{"Secret title":{correct:1,incorrect:2,unanswered:0}}};
const target={examId:"one",targetExamDate:new Date("2026-12-28"),exam:{name:"Hidden course",shortName:null}};
const student={coachingDrills:[],evaReviews:[],aiUsageLogs:[],brainRetries:[],id:"secret-id",examAttempts:[paper],candidateExamTargets:[target],practiceAttempts:[],
  dailyGoals:[],learningChecks:[],_count:{dailyExams:0,revisionQueue:0,studySessions:0,lessonProgress:0,
    topicProgress:0,brainSessions:0,brainGames:0,brainRetries:0,audioSessions:0,helpRequests:0,aiUsageLogs:0}};
const inactive={...student,examAttempts:[],candidateExamTargets:[]};
const row={id:"review-one",updatedAt:now,status:"QUEUED",evidence:evidenceFor({...student,examAttempts:[paper,{...paper,submittedAt:new Date(+paper.submittedAt-86400000)}]},window)};
const other={...row,id:"review-two",evidence:evidenceFor({...inactive,_count:{...inactive._count,revisionQueue:4}},window)};
const advice={performance:"Several answers were left blank.",nextStep:"Start with one short timed practice set.",
  improvement:{signal:"pacing",change:"Add a halfway checkpoint.",measure:"Track skipped answers next week."}};

describe("Individual daily EVA reviews",()=>{
  beforeEach(()=>{
    vi.resetAllMocks();
    m.day.mockResolvedValue({status:"STUDENTS"});
    m.update.mockResolvedValue({count:1});
    m.claim.mockResolvedValue({count:1});
    m.list.mockResolvedValue([]);
    m.queue.mockResolvedValue([row]);
    m.policy.mockResolvedValue({shared:500,routing:"adaptive"});
    m.generate.mockResolvedValue({ok:true,data:advice});
  });
  it("uses complete IST days and compares attempted answers excluding blanks",()=>{
    expect(window.day).toBe("2026-12-18");
    expect(window.from.toISOString()).toBe("2026-12-10T18:30:00.000Z");
    expect(reviewWindow(new Date(+window.end-1)).day).toBe("2026-12-17");
    const facts=evidenceFor({...student,examAttempts:[paper,paper,
      {...paper,submittedAt:new Date(+window.from-1),correctCount:4,incorrectCount:6}]},window);
    expect(accuracy(facts.current)).toBe(60);
    expect(changeInAccuracy(facts)).toBe(20);
    expect(facts.topic).toMatchObject({missed:4,papers:2});
    expect(facts.signals).toEqual(expect.arrayContaining(["progress","mistakes","practice","pacing"]));
    expect(changeInAccuracy(row.evidence)).toBeNull();
    expect(accuracy(row.evidence.previous)).toBeNull();
  });
  it("separates upcoming exams and does not export names, identifiers, free text or exact scores",()=>{
    const facts=evidenceFor({...student,candidateExamTargets:[target,{...target,examId:"two"}]},window);
    expect(facts.signals).toContain("upcoming");
    expect(row.evidence.signals).not.toContain("upcoming");
    expect(facts.exams.map(e=>e.papers)).toEqual([1,0]);
    expect(studentPrompt(facts)).not.toMatch(/hidden|secret|@|correctCount|submittedAt|2026|6\/10/i);
    expect(JSON.parse(studentPrompt(facts)).examPractice.map((e:{papers:string})=>e.papers)).toEqual(["one","none"]);
    expect(validateAdvice(advice,other.evidence).improvement).toBeNull();
    expect(validateAdvice(advice,facts).improvement).toBeNull();
    expect(validateAdvice(advice,row.evidence).improvement?.change).toContain("section replay");
    expect(validateAdvice({...advice,improvement:null},other.evidence).improvement).toBeNull();
  });
  it("pages through every eligible student, retaining students without evidence separately",async()=>{
    m.list.mockResolvedValueOnce(Array.from({length:100},(_,i)=>({...inactive,id:"empty-"+i}))).mockResolvedValueOnce([student]);
    await snapshotStudents(window);
    expect(m.list.mock.calls[0][0].where).toMatchObject({status:"ACTIVE",role:{in:["STUDENT","CANDIDATE"]},createdAt:{lt:window.end}});
    expect(m.list.mock.calls[1][0].where.id).toEqual({gt:"empty-99"});
    expect(m.save.mock.calls[0][0].data[0]).toMatchObject({status:"NO_DATA",evidence:{active:false,signals:[]}});
    expect(m.save.mock.calls[1][0]).toMatchObject({skipDuplicates:true,data:[{userId:student.id,status:"QUEUED"}]});
  });
  it("replaces a legacy summary, removes expired rows and never bills student credits",async()=>{
    m.day.mockResolvedValueOnce({status:"READY"});
    m.list.mockResolvedValueOnce([student]);
    await runSiteReview(now);
    expect(m.purge).toHaveBeenCalledWith({where:{day:{lt:"2026-11-19"}}});
    expect(m.update.mock.calls.at(-1)![0].data.status).toBe("STUDENTS");
    const request=m.generate.mock.calls[0][0];
    expect(request).toMatchObject({operation:"eva_student_review",requestKey:"eva-student-review/review-one",role:"review"});
    expect(request).not.toHaveProperty("userId");
    expect(m.claim.mock.calls.at(-1)![0]).toMatchObject({where:{id:row.id},data:{status:"READY",focus:"pacing",advice:{performance:advice.performance}}});
  });
  it("keeps prompts and results separate, including a completed review with no site idea",async()=>{
    m.queue.mockResolvedValueOnce([row,other]);
    m.generate.mockResolvedValueOnce({ok:true,data:advice}).mockResolvedValueOnce({ok:true,data:{...advice,
      performance:"Some revision items are pending.",improvement:null}});
    await runSiteReview(now);
    expect(m.generate.mock.calls[0][0].prompt).not.toContain("revision");
    expect(m.generate.mock.calls[1][0].prompt).not.toContain("pacing");
    expect(m.generate.mock.calls[1][0].prompt).toContain("revision");
    expect(m.claim.mock.calls.at(-1)![0]).toMatchObject({where:{id:other.id},data:{status:"READY",focus:null}});
  });
  it("excludes pre-launch activity, repeated ideas and shipped changes",async()=>{
    const since=new Date("2026-12-15T10:32:11Z");
    await snapshotStudents(reviewWindow(now,since));
    const query=m.list.mock.calls[0][0].select;
    expect(query.examAttempts.where.startedAt.gte).toEqual(since);
    expect(query.learningChecks.where.startedAt.gte).toEqual(since);
    expect(query._count.select.revisionQueue.where.createdAt.gte).toEqual(since);
    const twice={...student,examAttempts:[paper,{...paper,submittedAt:new Date(+paper.submittedAt-86400000)}]};
    expect(evidenceFor(twice,reviewWindow(now,new Date(0),["pacing"])).gaps).toEqual([]);
    expect(evidenceFor({...twice,evaReviews:[{focus:"pacing"}]},window).gaps).toEqual([]);
    expect(evidenceFor({...twice,examAttempts:[paper,paper]},window).gaps).toEqual([]);
  });
  it("avoids duplicate snapshots, claims and requests",async()=>{
    m.day.mockResolvedValueOnce(null);
    m.update.mockResolvedValueOnce({count:0});
    await runSiteReview(now);
    expect(m.queue).not.toHaveBeenCalled();
    m.claim.mockResolvedValueOnce({count:0});
    await runSiteReview(now);
    expect(m.save).not.toHaveBeenCalled();
    expect(m.generate).not.toHaveBeenCalled();
  });
  it("honours paused routing and disabled shared spending",async()=>{
    for(const policy of [{routing:"paused",shared:500},{routing:"adaptive",shared:0}]){
      m.policy.mockResolvedValueOnce(policy);
      await runSiteReview(now);
      expect(m.claim.mock.calls.at(-1)![0].data.status).toBe("PAUSED");
    }
    expect(m.generate).not.toHaveBeenCalled();
  });
  it("isolates one failed review and continues with the next student",async()=>{
    m.queue.mockResolvedValueOnce([other,row]);
    m.generate.mockResolvedValueOnce({ok:false,code:"FAILED"});
    await runSiteReview(now);
    expect(m.claim.mock.calls[1][0]).toMatchObject({where:{id:other.id},data:{status:"FAILED"}});
    expect(m.claim.mock.calls.at(-1)![0]).toMatchObject({where:{id:row.id},data:{status:"READY"}});
  });
});
