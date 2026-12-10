"use server";
import {chargeActivity,lockAccount} from "@/server/platform/training-wallet";
import {activityPrices} from "@/shared/activity-prices";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireStudyUser } from "@/server/platform/study-access";
import { prisma } from "@/server/db";
import {
  sundayWindow,
  weeklyScore,
  type MarkedWeeklyQuestion,
} from "@/shared/sunday-exam";
export async function openSunday(_:string,form:FormData){
  const user=await requireStudyUser(),window=sundayWindow();
  if(!window.open||window.next!==form.get("day")||!await prisma.weeklyRankPaper.count({where:{day:window.next}})) return "The Sunday exam is closed.";
  try {await prisma.$transaction(async tx=>{await lockAccount(tx,user.id);await chargeActivity(tx,user.id,"sunday/"+window.next,activityPrices.exam)});}catch(error){return error instanceof Error?error.message:"Could not start the exam."}
  revalidatePath("/app","layout");return "";
}
export async function submitSunday(day: string, input: Record<string, string>) {
  const user = await requireStudyUser();
  const window = sundayWindow();
  if (!window.open || window.next !== day)
    return { ok: false, message: "This Sunday’s exam has closed." };
  if (!await prisma.activityCharge.count({where:{userId:user.id,operation:"sunday/"+day}})) return {ok:false,message:"Start this Sunday’s exam first."};
  const answers = z
    .record(z.string().max(160), z.string().max(160))
    .safeParse(input);
  if (!answers.success)
    return { ok: false, message: "Check your answers and try again." };
  const paper = await prisma.weeklyRankPaper.findUnique({ where: { day } });
  const score =
    paper &&
    weeklyScore(
      paper.questions as unknown as MarkedWeeklyQuestion[],
      answers.data,
    );
  if (score == null)
    return { ok: false, message: "Answer each question before submitting." };
  await prisma.weeklyRankEntry.createMany({
    data: [{ day, userId: user.id, score }],
    skipDuplicates: true,
  });
  revalidatePath("/app/rank");
  revalidatePath("/app");
  revalidatePath("/admin/rankings");
  return { ok: true, message: "Your Sunday result is recorded." };
}
