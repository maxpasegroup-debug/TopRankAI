"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/server/db";
import { hasBrainPro } from "@/server/platform/pro";
import { requireStudyUser } from "@/server/platform/study-access";
import { audioAvailability, activeAudioPass, audioPassEnd } from "@/server/platform/audio-pass";
import { chargeActivity, lockAccount } from "@/server/platform/training-wallet";
import { TrainingAllowanceError } from "@/server/platform/ai-quota";
import { activityPrices } from "@/shared/activity-prices";

export async function unlockAudioPass(_: string, form: FormData) {
  const user = await requireStudyUser();
  if (form.get("price") !== String(activityPrices.audioMonth)) return "Refresh to see the current pass price.";
  try {
    const result = await prisma.$transaction(async tx => {
      await lockAccount(tx, user.id);
      if (!await hasBrainPro(user.id, tx)) return "The Brain Audio Library requires Pro.";
      const start = new Date();
      if (await tx.audioPass.findFirst({ where: activeAudioPass(user.id, start), select: { id: true } })) return;
      if (!(await audioAvailability(user.id, tx)).canBuy) return "The audio library opens when the first recording is published.";
      const id = randomUUID();
      const spent = await chargeActivity(tx, user.id, "audio-pass/" + id, activityPrices.audioMonth);
      if (!spent) throw new Error("Missing audio pass debit");
      await tx.audioPass.create({ data: { id, userId: user.id, start, end: audioPassEnd(start), monthly: spent.monthly, purchased: spent.purchased, earned: spent.earned } });
    });
    if (result) return result;
  } catch (error) {
    return error instanceof TrainingAllowanceError ? error.message : "The pass could not be opened. Please try again.";
  }
  revalidatePath("/app", "layout");
  redirect("/app/brain?view=audio");
}
