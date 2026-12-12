"use server";
import { publicMessage } from "@/server/platform/public-message";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStudyUser } from "@/server/platform/study-access";
import {
  dailyChallenge,
  challengeItems,
} from "@/server/platform/studio-brain";
import {chargeActivity,lockAccount} from "@/server/platform/training-wallet";
import {activityPrices} from "@/shared/activity-prices";
import { gameLevels, isGameLevel } from "@/shared/brain-games";
import { prisma } from "@/server/db";
export async function startChallenge(_: string, form: FormData) {
  const user = await requireStudyUser(),
    s = await dailyChallenge(user.id);
  if (form.get("day") !== s.day)
    return "A new study day has started. Refresh to open today’s challenge.";
  const level = form.get("difficulty") ?? gameLevels[s.difficulty - 1];
  if (!isGameLevel(level)) return "Choose an available difficulty.";
  const key = { userId: user.id, day: s.day };
  if (!s.finishedAt && !s.startedAt) {
    try { await prisma.$transaction(async tx=>{
      await lockAccount(tx,user.id);
      const started=await tx.brainSession.updateMany({where:{...key,startedAt:null},data:{startedAt:new Date(), difficulty:gameLevels.indexOf(level) + 1}});
      if(started.count) await chargeActivity(tx,user.id,"challenge/"+s.day,activityPrices.game);
    }); } catch(error) {return publicMessage(error, "Unable to start this challenge.")}
  }
  revalidatePath("/app","layout");
  redirect("/app/brain?view=challenge");
}

export async function playChallenge(_: string, form: FormData) {
  const user = await requireStudyUser();
  const s = await dailyChallenge(user.id);
  if (form.get("day") !== s.day) return "A new study day has started. Refresh to open today’s challenge.";
  if (!s.startedAt) return "Start today’s challenge first.";
  const key = {userId:user.id, day:s.day};
  if (!s.finishedAt) {
    if (s.kind === "Memory" && Date.now() - s.startedAt.getTime() < 8000)
      return "Finish reading the word sequence first.";
    const items = challengeItems(s);
    if (items.some((_, i) => !String(form.get("answer" + i) ?? "").trim()))
      return "Answer all three prompts to finish.";
    const answerReview = items.map((item, i) => {
      const chosen = String(form.get("answer" + i)).trim();
      return { label: item.prompt, chosen, expected: item.answer, correct: chosen === item.answer };
    });
    if (answerReview.some((row, i) => !items[i].choices.includes(row.chosen))) return "Choose one of the available answers.";
    const correct = answerReview.filter(row => row.correct).length;
    await prisma.brainSession.updateMany({
      where: { ...key, finishedAt: null, startedAt: { not: null } },
      data: { correct, answerReview, finishedAt: new Date() },
    });
  }
  revalidatePath("/app","layout");
  return "";
}
