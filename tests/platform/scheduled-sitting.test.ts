import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { directoryDefaultParts, type PatternPart } from "@/server/platform/patterns";
import { dailySchedule } from "@/shared/daily-workload";
import { preparationWindow, sittingKey } from "@/server/platform/scheduled-sitting";

const db=vi.hoisted(()=>({
  studyDream:{findUnique:vi.fn()}, candidateExamTarget:{findMany:vi.fn()}, paperPreparation:{createMany:vi.fn(),updateMany:vi.fn(),count:vi.fn()},
  activityCharge:{findUnique:vi.fn(),update:vi.fn()},
  notification:{createMany:vi.fn()}, $transaction:vi.fn(), studioRecording:{findFirst:vi.fn()},user:{findUnique:vi.fn()},
}));
const read=vi.hoisted(()=>({exams:vi.fn(),schedule:vi.fn(),restore:vi.fn()}));
const wallet=vi.hoisted(()=>({chargeActivity:vi.fn(),lockAccount:vi.fn()}));
vi.mock("@/server/platform/training-wallet",async original=>({...await original<typeof import("@/server/platform/training-wallet")>(),...wallet}));
vi.mock("@/server/db",()=>({prisma:db}));
vi.mock("@/server/platform/official-monitor",()=>({refreshExamSources:vi.fn()}));
vi.mock("@/server/platform/directory-training",()=>({restoreDirectoryTargets:read.restore}));
vi.mock("@/server/platform/candidate",()=>({getCandidateExams:read.exams,partForSlot:(exam:{part?:PatternPart})=>exam.part ?? ({code:"LOGIC",verified:true,sourceUrl:"https://example.org/scheme",totalQuestions:12,totalMarks:12,durationMinutes:15,sections:[{name:"Logic",subjectCode:"LOGIC",questionCount:12,mcqCount:12,marksPerQuestion:1,negativeMarks:0}]})}));
vi.mock("@/server/platform/paper-schedule",()=>({getPaperSchedule:read.schedule}));
import { schedulePapers,purchasePaper } from "@/server/platform/paper-preparation";
import { partForSlot } from "@/server/platform/candidate";
import { audioAvailability } from "@/server/platform/audio-pass";

const opens=new Date("2026-12-11T06:30:00Z");
beforeEach(()=>{
  vi.clearAllMocks(); vi.useFakeTimers();vi.setSystemTime(new Date(+opens-600000));
  db.candidateExamTarget.findMany.mockResolvedValue([{userId:"learner"}]);
  read.exams.mockResolvedValue([{targetId:"target",examId:"exam",code:"KERALA_PSC",name:"Kerala PSC",level:"BEGINNER",monthlyUntil:new Date(+opens+86400000)}]);
  read.schedule.mockResolvedValue([{slot:0,startsAt:opens,status:"SCHEDULED",hasPaper:false}]);
  db.$transaction.mockImplementation(fn=>fn(db));
  db.paperPreparation.createMany.mockResolvedValue({count:2});
  db.paperPreparation.updateMany.mockResolvedValue({count:0});
});
afterEach(()=>vi.useRealTimers());
it("opens preparation at T minus ten minutes and separates learners, times and levels",()=>{
  expect([-600001,-600000,-1,0,1].map(delta=>preparationWindow(opens,new Date(+opens+delta)))).toEqual([false,true,true,false,false]);
  const id=(target:string,delta:number,level:"BEGINNER"|"ADVANCED")=>sittingKey(target,"2026-12-11",0,new Date(+opens+delta),level,"practice");
  expect(new Set([id("a",0,"BEGINNER"),id("b",0,"BEGINNER"),id("a",1,"BEGINNER"),id("a",0,"ADVANCED")]).size).toBe(4);
});
it("reminds inside the window without ordering or charging for a paper",async()=>{
  vi.setSystemTime(+opens-600001); await schedulePapers();
  expect(db.$transaction).not.toHaveBeenCalled();
  vi.setSystemTime(+opens-600000);await schedulePapers();
  const jobs=db.paperPreparation.createMany.mock.calls.map(([x])=>x.data).flat().filter(job=>job.kind==="SINGLE_CHOICE");
  expect(jobs).toHaveLength(0);
  expect(db.$transaction).not.toHaveBeenCalled();
  expect(db.notification.createMany.mock.calls[0][0]).toMatchObject({skipDuplicates:true,data:[{title:"Prepare your paper · 10 min until your exam"}]});
  vi.setSystemTime(+opens);await schedulePapers();
  expect(db.notification.createMany).toHaveBeenCalledTimes(1);
  expect(db.notification.createMany.mock.calls[0][0].data[0].href).toBe("/app/training/open?exam=KERALA_PSC");
});
it("offers free accounts preparation ten minutes before a sitting across IST midnight",async()=>{
  const tomorrow=new Date("2026-12-11T18:34:00Z");
  vi.setSystemTime(+tomorrow-600000);
  const [exam]=await read.exams();
  read.exams.mockResolvedValue([{...exam,monthlyUntil:null}]);
  read.schedule.mockResolvedValueOnce([]).mockResolvedValue([{slot:0,startsAt:tomorrow,status:"SCHEDULED",hasPaper:false}]);
  await schedulePapers();
  const message=db.notification.createMany.mock.calls[0][0].data[0];
  expect(message.title).toContain("10 min");
  expect(db.candidateExamTarget.findMany.mock.calls[0][0].where.user).not.toHaveProperty("subscription");
  expect(wallet.chargeActivity).not.toHaveBeenCalled();
  expect(db.paperPreparation.createMany.mock.calls.flatMap(([x])=>x.data).map(j=>j.kind)).toEqual(["SOURCES"]);
});
it("queues exactly the NORCET I split at T minus ten after a free student confirms", async()=>{
  const part = directoryDefaultParts("AIIMS_NORCET")[0];
  const exam = {...(await read.exams())[0],code:"AIIMS_NORCET",monthlyUntil:null,part};
  const day = "2026-12-11";
  const key = sittingKey(exam.targetId,day,0,opens,exam.level,part);
  wallet.chargeActivity.mockResolvedValueOnce({monthly:0,purchased:0,earned:10});
  await purchasePaper("learner",exam,0,day,key,10);
  expect(wallet.chargeActivity).toHaveBeenCalledWith(db,"learner","prepare/"+key,10);
  const jobs = db.paperPreparation.createMany.mock.calls[0][0].data;
  expect(jobs.every((j:{part:string})=>j.part==="STAGE_I")).toBe(true);
  expect([0,1].map(section => jobs.reduce((n:number,j:{section:number;quantity:number}) =>
    n + (j.section===section ? j.quantity : 0),0))).toEqual([20,80]);
});
it("schedules the next paper after the selected gap from submission",()=>{
  const papers=[{slot:0,status:"SUBMITTED",submittedAt:opens,attempt:null}];
  const second=dailySchedule(new Date("2026-12-11T00:00:00Z"),2,30,papers,null,400,17)[1];
  expect(+second.startsAt).toBe(+opens+17*60000);
});
it("validates the shown quote, charges once and queues work only after wallet authorization",async()=>{
  const [exam]=await read.exams();
  const day="2026-12-11";
  const key=sittingKey(exam.targetId,day,0,opens,exam.level,partForSlot(exam,opens,0)!);
  const buy=(cost=10)=>purchasePaper("learner",exam,0,day,key,cost);
  await expect(buy(1)).rejects.toThrow(/quote/);
  expect(wallet.chargeActivity).not.toHaveBeenCalled();
  db.studyDream.findUnique.mockResolvedValueOnce({waitingForResult:true});
  await expect(buy()).rejects.toThrow(/Resume/);
  expect(wallet.chargeActivity).not.toHaveBeenCalled();
  wallet.chargeActivity.mockRejectedValueOnce(new Error("Insufficient credits"));
  await expect(buy()).rejects.toThrow(/credits/);
  expect(db.paperPreparation.createMany).not.toHaveBeenCalled();
  wallet.chargeActivity.mockResolvedValue({monthly:5,purchased:0,earned:0});
  await buy();
  expect(db.paperPreparation.createMany.mock.calls[0][0].data).toHaveLength(2);
  expect(db.activityCharge.update.mock.calls[0][0].data.paperState).toBe("pending");
  db.activityCharge.findUnique.mockResolvedValueOnce({paperState:"pending"});
  await buy();
  expect(db.paperPreparation.createMany).toHaveBeenCalledTimes(1);
  expect(wallet.chargeActivity).toHaveBeenCalledTimes(2);
});
it("only allows a wallet purchase with published audio or the account exception",async()=>{
  db.studioRecording.findFirst.mockResolvedValue(null);
  db.user.findUnique.mockResolvedValue({emptyAudioPreview:false});
  await expect(audioAvailability("normal")).resolves.toEqual({empty:true,canBuy:false});
  expect(db.studioRecording.findFirst.mock.calls[0][0].where.published).toBe(true);
  db.user.findUnique.mockResolvedValue({emptyAudioPreview:true});
  await expect(audioAvailability("preview")).resolves.toEqual({empty:true,canBuy:true});
  db.user.findUnique.mockResolvedValue({emptyAudioPreview:false});
  db.studioRecording.findFirst.mockResolvedValue({id:"released"});
  await expect(audioAvailability("normal")).resolves.toEqual({empty:false,canBuy:true});
});
