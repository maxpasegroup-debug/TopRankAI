"use server";
import { chargeActivity, lockAccount } from "@/server/platform/training-wallet";
import { activityPrices } from "@/shared/activity-prices";
import { redirect } from "next/navigation";
import { rankingAdmission } from "@/server/platform/weekly-exam";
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
    !(await prisma.weeklyRankPaper.count({ where: { day } }))
  )
    return "A new Ranking Test is available. Refresh My Rank to start it.";
  try {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT day FROM "WeeklyRankPaper" WHERE day=${day} FOR SHARE`;
      await lockAccount(tx, user.id);
      if (!await tx.activityCharge.count({ where: rankingAdmission(user.id, day) })) {
        await chargeActivity(tx, user.id, "sunday/" + day, activityPrices.exam);
      }
    });
  } catch (error) {
    return error instanceof Error ? error.message : "Could not start the exam.";
  }
  revalidatePath("/app", "layout");
  redirect("/app/rank?view=test");
}
export async function submitSunday(day: string, input: Record<string, string>) {
  const user = await requireStudyUser();
  const window = sundayWindow();
  if (day !== window.latest)
    return { ok: false, message: "This Ranking Test has closed. Open My Rank for the current test." };
  if (
    !(await prisma.activityCharge.count({
      where: rankingAdmission(user.id, day),
    }))
  )
    return { ok: false, message: "Start the Ranking Test in My Rank first." };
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
    return { ok: false, message: "One of the selected options is invalid. Refresh the test and try again." };
  await prisma.weeklyRankEntry.createMany({
    data: [{ day, userId: user.id, score }],
    skipDuplicates: true,
  });
  revalidatePath("/app/rank");
  revalidatePath("/app");
  revalidatePath("/admin/rankings");
  return { ok: true, message: "Your score is on the leaderboard." };
}
