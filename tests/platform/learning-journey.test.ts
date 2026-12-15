import { afterEach, describe, expect, it, vi } from "vitest";
import { generalItems, nextCheckDate, remainingTopic, scoreCheck } from "@/server/platform/learning-check";
import { scheduleConflict, type DreamSchedule } from "@/server/platform/schedule-conflicts";
import { getWeeklyReport } from "@/server/platform/reports";
import type { CandidateExam } from "@/server/platform/candidate";

const db = vi.hoisted(() => ({examAttempt:{findMany:vi.fn()}}));
vi.mock("@/server/db", () => ({prisma:db}));
vi.mock("@/server/platform/candidate", () => ({computeStreak:vi.fn().mockResolvedValue(1)}));

describe("corrective practice", () => {
  const submittedAt = new Date("2026-12-07T12:00Z");
  const reviewedAt = new Date("2026-12-10T12:00Z");
  it("measures observed answers by subject and topic and opens a fresh check a day after review", () => {
    const result = scoreCheck(generalItems,[0,2,3,1]);
    expect(result).toMatchObject({correct:3,total:4,focus:"Ratios"});
    expect(result.subjects).toContainEqual({name:"Numerical reasoning",total:1,correct:0});
    expect(nextCheckDate({submittedAt,result,reviewedAt:null})).toBeNull();
    expect(nextCheckDate({submittedAt,result,reviewedAt})).toEqual(new Date("2026-12-11T12:00Z"));
  });
  it("returns to other missed topics after a successful correction",()=>{
    const baseline=scoreCheck(generalItems,[0,0,3,1]);
    const corrected=scoreCheck([generalItems[0]],[1]);
    expect(remainingTopic([corrected,baseline])?.name).toBe("Ordering");
  });
  it("schedules a later check after a perfect assessment", () => {
    const result = scoreCheck(generalItems,generalItems.map(q=>q.key));
    expect(nextCheckDate({submittedAt,result,reviewedAt:null})).toEqual(new Date("2026-12-14T12:00Z"));
  });
});

describe("multiple dream schedules", () => {
  const exam:DreamSchedule={code:"A",name:"First dream",start:480,count:2,gap:15,duration:60};
  const b = { ...exam, code:"B",name:"Second dream",count:1,duration:15 };
  it("permits a sitting that fits exactly in the gap and detects a second-sitting conflict", () => {
    expect(scheduleConflict([exam,{...b,start:540}])).toBeNull();
    expect(scheduleConflict([exam,{...b,start:555}])).toContain("Second dream");
  });
  it("checks the shorter paper in a rotating set when it moves the next sitting earlier",()=>{
    const rotating={...exam,start:480,duration:120,rotation:{durations:[30,120],dayOffset:0}};
    expect(scheduleConflict([rotating,{...b,start:520,duration:10}])).toContain("overlap");
  });
  it("checks sittings crossing midnight and skips an unrelated edit", () => {
    const windows=[{...exam,start:1430,count:1},{...b,start:0}];
    expect(scheduleConflict(windows)).toContain("overlap");
    expect(scheduleConflict(windows,new Set(["C"]))).toBeNull();
  });
});

describe("weekly accuracy", () => {
  afterEach(()=>vi.useRealTimers());
  it("requires attempted answers in both periods even when papers were submitted",async()=>{
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-15T12:00Z"));
    const base={id:"p",submittedAt:new Date("2026-12-14T12:00Z"),correctCount:1,incorrectCount:1,unansweredCount:1,timeTakenSeconds:60};
    const old={...base,submittedAt:new Date("2026-12-07T12:00Z"),correctCount:0,incorrectCount:0};
    db.examAttempt.findMany.mockResolvedValue([base,old]);
    const exam={examId:"test"} as CandidateExam;
    const report=await getWeeklyReport("learner",exam,true);
    expect(report.delta.accuracy).toBeNull();
    expect(report.weeks).toHaveLength(4);
    expect(report.insight).not.toContain("improved by");
    db.examAttempt.findMany.mockResolvedValue([base,{...old,incorrectCount:1}]);
    expect((await getWeeklyReport("learner",exam)).delta.accuracy).toBe(50);
  });
});
