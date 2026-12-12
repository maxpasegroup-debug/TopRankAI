"use server";
import { publicMessage } from "@/server/platform/public-message";
import { chargeActivity, lockAccount } from "@/server/platform/training-wallet";
import { activityPrices } from "@/shared/activity-prices";
import { redirect } from "next/navigation";
import { availableWeeklyPaper, rankingAdmission, rankingStartTime } from "@/server/platform/weekly-exam";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireStudyUser } from "@/server/platform/study-access";
import { prisma } from "@/server/db";
import {
  sundayWindow,
  weeklyScore,
  type MarkedWeeklyQuestion,
} from "@/shared/sunday-exam";
export async function openSunday(_: string, form: FormData) {
  const user = await requireStudyUser(),
    window = sundayWindow();
  const day = String(form.get("day"));
  if (
    day !== window.latest ||
    !(await availableWeeklyPaper(day))
  )
    return "A new Ranking Test is available. Refresh My Rank to start it.";
  try {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT day FROM "WeeklyRankPaper" WHERE day=${day} FOR SHARE`;
      await lockAccount(tx, user.id);
      const admission = await tx.activityCharge.findFirst({ where: rankingAdmission(user.id, day), orderBy: { operation: "asc" } });
      if (!admission) await chargeActivity(tx, user.id, "sunday/" + day, activityPrices.exam);
      if (!admission || !rankingStartTime(admission, day)) {
        await tx.activityCharge.update({ where: { userId_operation: { userId: user.id, operation: admission?.operation ?? "sunday/" + day } }, data: { rankingStartedAt: new Date() } });
      }
    });
  } catch (error) {
    return publicMessage(error, "Could not start the exam.");
  }
  revalidatePath("/app", "layout");
  redirect("/app/rank?view=test");
}
export async function submitSunday(day: string, input: Record<string, string>) {
  const user = await requireStudyUser();
  const window = sundayWindow();
  if (day !== window.latest)
    return { ok: false, message: "This Ranking Test has closed. Open My Rank for the current test." };
  const answers = z
    .record(z.string().max(160), z.string().max(160))
    .safeParse(input);
  if (!answers.success)
    return { ok: false, message: "Check your answers and try again." };
  const paper = await availableWeeklyPaper(day);
  const score =
    paper &&
    weeklyScore(
      paper.questions as unknown as MarkedWeeklyQuestion[],
      answers.data,
    );
  if (score == null)
    return { ok: false, message: "Choose one answer for every question before submitting." };
  const accepted = await prisma.$transaction(async tx => {
    await lockAccount(tx, user.id);
    const admission = await tx.activityCharge.findFirst({ where: rankingAdmission(user.id, day), orderBy: { operation: "asc" } });
    const start = rankingStartTime(admission, day);
    if (!start) return false;
    const submittedAt = new Date();
    const elapsedSeconds = Math.max(0, Math.floor((+submittedAt - +start) / 1000));
    await tx.weeklyRankEntry.createMany({ data: [{ day, userId: user.id, score, submittedAt, elapsedSeconds }], skipDuplicates: true });
    return true;
  });
  if (!accepted) return { ok: false, message: "Start the Ranking Test in My Rank first." };
  revalidatePath("/app/rank");
  revalidatePath("/app");
  revalidatePath("/admin/rankings");
  return { ok: true, message: "Your score is on the leaderboard." };
}
