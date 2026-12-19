import { describe, it, vi, expect, beforeEach } from "vitest";
import { saveSundayDraft, submitSunday } from "@/server/actions/weekly-exam";
import { readRankDraft } from "@/server/platform/ranking-draft";
import { conversations, inProgress } from "@/server/mobile/sync";
import { sundayWindow } from "@/shared/sunday-exam";
import type { Book } from "@/server/mobile/student";

const db = vi.hoisted(() => ({
  activityCharge: { findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn() },
  weeklyRankEntry: { findUnique: vi.fn(), createMany: vi.fn() },
  learnerExamNote: { findFirst: vi.fn() },
  examAttempt: {findMany: vi.fn()},
  learningCheck: {findMany: vi.fn()},
  $queryRaw: vi.fn(),
  $transaction: vi.fn(),
}));
vi.mock("@/server/db", () => ({ prisma: db }));
vi.mock("@/server/platform/study-access", () => ({ requireStudyUser: async () => ({ id: "learner" }) }));
vi.mock("@/server/platform/learning-check", () => ({ GENERAL: "general" }));
vi.mock("@/server/platform/training-wallet", () => ({ lockAccount: vi.fn(), chargeActivity: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/server/platform/weekly-exam", async importOriginal => ({
  ...await importOriginal<typeof import("@/server/platform/weekly-exam")>(),
  availableWeeklyPaper: async () => ({ questions }),
}));
const questions = ["q1","q2"].map(id => ({id,text:id,choices:[{id:"a",text:"one"},{id:"b",text:"two"}],correctId:"a"}));
const day = sundayWindow().latest;
const draft = {revision:0, index:1, answers:{q1:"b"}};
const admission = {operation:"sunday/"+day, rankingStartedAt:new Date(), rankingDraft:null};

beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation(cb => cb(db));
  db.activityCharge.findUnique.mockResolvedValue(admission);
  db.weeklyRankEntry.findUnique.mockResolvedValue(null);
});

describe("device handoff", () => {
  it("restricts answers and position to the current frozen test", () => {
    expect(readRankDraft({...draft,correctId:"b"},questions)).toEqual(draft);
    for(const value of [{...draft,index:2},{...draft,answers:{q3:"a"}},{...draft,answers:{q1:"unknown"}}])
      expect(readRankDraft(value,questions)).toBeUndefined();
  });
  it("saves position and choices for the signed-in learner only, rejects concurrent changes", async () => {
    expect(await saveSundayDraft(day,draft)).toEqual({ok:true,revision:1});
    expect(db.activityCharge.update).toHaveBeenCalledWith({
      where:{userId_operation:{userId:"learner",operation:"sunday/"+day}}, data:{rankingDraft:{...draft,revision:1}}});
    const saved = {...admission,rankingDraft:{...draft,revision:1}};
    db.activityCharge.findUnique.mockResolvedValue(saved);
    db.activityCharge.findFirst.mockResolvedValue(saved);
    expect((await saveSundayDraft(day,draft)).ok).toBe(false);
    const answers = {q1:"a",q2:"b"};
    expect((await submitSunday(day,answers,0)).ok).toBe(false);
    expect(db.weeklyRankEntry.createMany).not.toHaveBeenCalled();
    expect((await submitSunday(day,answers,1)).ok).toBe(true);
    expect(db.weeklyRankEntry.createMany).toHaveBeenCalledOnce();
    expect(db.activityCharge.update.mock.calls[1][0].data.rankingDraft).not.toEqual(saved.rankingDraft);
  });
  it("cannot create a draft before starting or after submission or closing", async () => {
    db.activityCharge.findUnique.mockResolvedValueOnce(null);
    expect((await saveSundayDraft(day,draft)).ok).toBe(false);
    db.weeklyRankEntry.findUnique.mockResolvedValue({score:10});
    expect((await saveSundayDraft(day,draft)).ok).toBe(false);
    expect((await saveSundayDraft("2000-01-01",draft)).ok).toBe(false);
    expect(db.activityCharge.update).not.toHaveBeenCalled();
  });
  it("finds live papers and assessments beyond the active dream", async () => {
    db.examAttempt.findMany.mockResolvedValue([{dailyExamId:"paper-id",exam:{name:"Exam"},dailyExam:{title:"Daily"},draftIndex:4}]);
    db.learningCheck.findMany.mockResolvedValue([{scope:"OTHER"}]);
    const items=await inProgress("learner",{dreams:[{code:"OTHER",exam:{name:"Other"}}]} as unknown as Book);
    expect(items.map(i=>i.id)).toEqual(["paper-id","OTHER",day]);
    expect(db.examAttempt.findMany.mock.calls[0][0].where).toMatchObject({userId:"learner",status:"IN_PROGRESS",reviewStartedAt:null,deadline:{gt:expect.any(Date)}});
    expect(db.learningCheck.findMany.mock.calls[0][0].where).toEqual({userId:"learner",scope:{in:["general","OTHER"]},submittedAt:null});
  });
  it("restores latest named chats, note-linked chats and original history in chronological order", async () => {
    const id="0f91f60d-218d-4391-9673-ce24b383eb49";
    db.$queryRaw.mockResolvedValue([{id,title:"Physics"}]);
    db.activityCharge.findMany.mockResolvedValue([{prompt:"second"},{prompt:"first"}]);
    const first=await conversations("learner","exam",{});
    expect(first.threadId).toBe(id);
    expect(first.messages.map(i=>i.prompt)).toEqual(["first","second"]);
    await conversations("learner","exam",{threadId:"history"});
    expect(db.activityCharge.findMany.mock.calls[1][0].where).toMatchObject({userId:"learner",threadId:null,examId:"exam"});
    db.learnerExamNote.findFirst.mockResolvedValue({examId:"other"});
    await conversations("learner","exam",{threadId:id});
    expect(db.learnerExamNote.findFirst.mock.calls[0][0].where).toEqual({userId:"learner",id});
    expect(db.activityCharge.findMany.mock.calls[2][0].where).toMatchObject({userId:"learner",threadId:id,examId:"other"});
  });
});
