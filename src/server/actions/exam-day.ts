"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuth } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { assertStudent } from "@/server/student/service";
import { coachingStyles, experiences, helpfulnessChoices } from "@/shared/exam-day";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { lockAccount } from "@/server/platform/training-wallet";
import { ACTIVE_EXAM_COOKIE } from "@/server/platform/cookies";
import { localDateKey } from "@/server/platform/utils";
import { savedScheduleConflict } from "@/server/platform/schedule-conflicts";
import { StudyMessage } from "@/server/platform/public-message";

const identity = {code:z.string().min(1).max(100),date:z.iso.date()};
const inputSchema = z.discriminatedUnion("action", [
  z.object({...identity,action:z.literal("later"),day:z.iso.date().optional()}),
  z.object({...identity,action:z.literal("finish"),experience:z.enum(experiences),
    helpfulness:z.enum(helpfulnessChoices),style:z.enum(coachingStyles),
    feedback:z.string().trim().max(600),decision:z.enum(["continue","pause","switch","new"]),
    nextCode:z.string().max(100).optional()}),
]);
export async function saveExamDayCheckIn(input:unknown) {
  const user = await requireAuth();
  assertStudent(user);
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return {ok:false as const,message:"Check your answers and try again."};
  const answer = parsed.data;
  const book = await getDreamBook(user.id);
  const dream = book.dreams.find(d=>d.code===answer.code);
  const now = new Date();
  const today = localDateKey(now,book.timezone);
  if (!dream || dream.date!==answer.date || answer.date>today)
    return {ok:false as const,message:"This exam date has changed. Open Dream Book to see your current plan."};
  if (answer.action==="later" && answer.day && answer.day<=today)
    return {ok:false as const,message:"Choose a future day for me to check back."};
  const next = answer.action==="finish" && answer.decision==="switch"
    ? book.dreams.find(d=>d.code===answer.nextCode && d.code!==dream.code && !d.waitingForResult) : undefined;
  if (answer.action==="finish" && answer.decision==="switch" && !next)
    return {ok:false as const,message:"Choose another dream from your book."};

  const key = {userId:user.id,code:dream.code,targetDate:new Date(dream.date)};
  const where = {userId_code_targetDate:key};
  const status = await prisma.$transaction(async tx=>{
    await lockAccount(tx,user.id);
    const previous = await tx.examDayCheckIn.findUnique({where});
    if (previous?.completedAt) return "saved";
    const row = await tx.studyDream.findUnique({where:{userId_code:{userId:user.id,code:dream.code}}});
    const examTarget = dream.target ? await tx.candidateExamTarget.findFirst({
      where:{id:dream.target.targetId,userId:user.id,active:true},select:{targetExamDate:true},
    }) : null;
    const currentDate = examTarget?.targetExamDate ?? row?.targetDate;
    if (row?.archived || row?.waitingForResult || (dream.target && !examTarget) ||
        currentDate?.toISOString().slice(0,10)!==answer.date) return "changed";
    if (answer.action==="later") {
      const schedule = {remindOn:answer.day ? new Date(answer.day) : null,
        remindAfter:answer.day ? null : new Date(+now+2*60*60*1000)};
      await tx.examDayCheckIn.upsert({where,create:{...key,...schedule},update:schedule});
      return "later";
    }
    if (next) {
      const nextRow=await tx.studyDream.findUnique({where:{userId_code:{userId:user.id,code:next.code}}});
      if (nextRow?.archived || nextRow?.waitingForResult || (next.target && !await tx.candidateExamTarget.findFirst({where:{id:next.target.targetId,userId:user.id,active:true},select:{id:true}}))) return "changed";
    }
    const reflection = {completedAt:now,experience:answer.experience,helpfulness:answer.helpfulness,
      coachingStyle:answer.style,feedback:answer.feedback || null,decision:answer.decision,
      nextDreamCode:next?.code ?? null,remindOn:null,remindAfter:null};
    await tx.examDayCheckIn.upsert({where,create:{...key,...reflection},update:reflection});
    if (answer.decision!=="continue") {
      await tx.studyDream.upsert({where:{userId_code:{userId:user.id,code:dream.code}},
        create:{userId:user.id,code:dream.code,aspiration:dream.title,targetDate:key.targetDate,level:dream.level,waitingForResult:true},
        update:{waitingForResult:true}});
    }
    if (next) {
      const focus = {focusDreamCode:next.code,targetExamId:next.target?.examId ?? null};
      await tx.studentProfile.upsert({where:{userId:user.id},create:{userId:user.id,...focus},update:focus});
    }
    return "finished";
  });
  if (status==="changed") return {ok:false as const,message:"Your dream changed while we were talking. Reopen My World to check it."};
  if (status==="finished" && next) (await cookies()).set(ACTIVE_EXAM_COOKIE,next.code,{path:"/",sameSite:"lax",maxAge:31536000});
  revalidatePath("/app","layout");
  return {ok:true as const,href:status==="finished" && answer.action==="finish" && answer.decision==="new" ? "/app/dream-book?add=1&focus=1" : "/app"};
}

export async function resumeDreamLearning(code:string) {
  const user=await requireAuth();
  assertStudent(user);
  const book=await getDreamBook(user.id);
  const dream=book.dreams.find(d=>d.code===code && d.waitingForResult);
  if (!dream) return {ok:false,message:"This dream is already active or has been removed."};
  try {
    await prisma.$transaction(async tx=>{
      await lockAccount(tx,user.id);
      await tx.studyDream.updateMany({where:{userId:user.id,code,archived:false,waitingForResult:true},data:{waitingForResult:false}});
      const conflict=await savedScheduleConflict(tx,user.id,new Set([dream.exam.code]));
      if (conflict) throw new StudyMessage(conflict);
    });
  } catch (error) {
    if (error instanceof StudyMessage) return {ok:false,message:error.message};
    throw error;
  }
  revalidatePath("/app","layout");
  return {ok:true,message:"Learning resumed for "+(dream.exam.shortName || dream.exam.name)+"."};
}
