import type { EvaStudentReview } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { logger } from "@/server/logger";
import { BudgetError, currentPolicy } from "@/server/ai/eva-spend";
import { claudeReviewSchema, generateStructured } from "@/server/ai/providers";
import { shiftDay } from "@/shared/study-calendar";
import { snapshotStudents, studentsOnly } from "./eva-observations";
import { evidenceSchema, responseSchema, reviewWindow, studentPrompt, validateAdvice } from "./eva-review";

const system = [
  "You are EVA. Advise a TopRank AI administrator about ONE learner using only this learner's observations.",
  "Write in plain English. In performance explain a specific strength, gap or uncertainty. Do not repeat data mechanically.",
  "In nextStep give a concrete study intervention for this learner, with an example. If evidence is sparse say what to check next.",
  "Only approve one eligibleExperiments entry if the pattern strongly warrants a website change. Copy its signal, change and measure exactly. When empty or uncertain, improvement MUST be null.",
  "Use null for improvement if the evidence does not justify a product change. Never invent results, subjects, causes, identities or a diagnosis.",
  "Support independent thinking, confidence and habits through actions. Never rate personality or IQ or treat a retry or support request as failure.",
  "Already present: exam and schedule editing, goals and reminders, flag and skip, timed papers, revision queues, automatic saving, analytics, fresh retests, assessment reviews, personal coaching, audio quests, Brain Studio game previews, hints, retries and ticket replies.",
  "Suggest changes to those tools. Keep each field to one or two short sentences. No sales pitches or promises.",
].join(" ");

async function reviewStudent(row:EvaStudentReview) {
  const table=prisma.evaStudentReview;
  const claimedAt=new Date();
  const claim=await table.updateMany({
    where:{id:row.id,status:row.status,updatedAt:row.updatedAt,user:studentsOnly},
    data:{status:"RUNNING",updatedAt:claimedAt},
  });
  if(!claim.count) return;
  const where={id:row.id,status:"RUNNING",updatedAt:claimedAt};
  try {
    const facts=evidenceSchema.parse(row.evidence);
    const result=await generateStructured({
      // A stable internal key makes a stale claim safe to resume. No student ID or
      // review ID is included in the provider request, or charged to student credits.
      operation:"eva_student_review",requestKey:"eva-student-review/"+row.id,role:"review",
      system,prompt:studentPrompt(facts),maxOutputTokens:1024,
      schema:responseSchema,reviewOutputSchema:claudeReviewSchema(responseSchema),
    });
    if(result.ok){
      const advice=validateAdvice(result.data,facts);
      await table.updateMany({where,data:{status:"READY",advice,focus:advice.improvement?.signal ?? null}});
      return;
    }
    const status=result.code==="NOT_CONFIGURED"?"UNAVAILABLE":"FAILED";
    await table.updateMany({where,data:{status}});
    return status;
  } catch(error) {
    const status=error instanceof BudgetError?"PAUSED":"FAILED";
    await table.updateMany({where,data:{status}});
    return status;
  }
}

export async function runSiteReview(now=new Date()) {
  const rule=await prisma.coachingRule.findUniqueOrThrow({where:{id:"current"}});
  const window=reviewWindow(now,rule.observationsFrom,rule.retiredIdeas);
  const {day}=window;
  const table=prisma.evaStudentReview;
  const stale=new Date(+now-30*60_000);
  const daily=prisma.evaSiteReview;
  const existing=await daily.findUnique({where:{day},select:{status:true}});
  // A legacy site-wide result does not mean anyone received an individual review.
  if(existing?.status!=="STUDENTS"){
    if(!existing) await daily.createMany({data:[{day}],skipDuplicates:true});
    const claim=await daily.updateMany({
      where:{day,status:{not:"STUDENTS"},OR:[{status:{not:"SNAPSHOT"}},{updatedAt:{lte:stale}}]},
      data:{status:"SNAPSHOT",updatedAt:now,attempts:{increment:1}},
    });
    if(!claim.count) return;
    await table.deleteMany({where:{day:{lt:shiftDay(day,-29)}}});
    await snapshotStudents(window);
    await daily.updateMany({where:{day,status:"SNAPSHOT",updatedAt:now},
      data:{status:"STUDENTS",finishedAt:new Date()}});
  }
  const waiting={day,user:studentsOnly,OR:[
    {status:"QUEUED"},{status:{in:["RUNNING","PAUSED","UNAVAILABLE"]},updatedAt:{lte:stale}},
  ]};
  const queue=await table.findMany({where:waiting,orderBy:{id:"asc"},take:40});
  if(!queue.length) return;
  const policy=await currentPolicy();
  if(!policy.shared || policy.routing==="paused"){
    await table.updateMany({where:waiting,data:{status:"PAUSED"}});
    return;
  }
  for(const row of queue){
    const status=await reviewStudent(row);
    if(status==="PAUSED" || status==="UNAVAILABLE"){
      await table.updateMany({where:waiting,data:{status}});
      return;
    }
  }
}

let timer:NodeJS.Timeout | undefined;
export function startSiteReviews() {
  if(timer) return;
  let busy=false;
  async function tick() {
    if(busy) return;
    busy=true;
    try { await runSiteReview(); }
    catch { logger.warn("EVA student review scheduler unavailable"); }
    finally { busy=false; }
  }
  void tick();
  timer=setInterval(tick,10*60_000).unref();
}
