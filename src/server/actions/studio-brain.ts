"use server";
import { revalidatePath } from "next/cache";
import { requireStudyUser } from "@/server/platform/study-access";
import {
  dailyChallenge,
  challengeItems,
} from "@/server/platform/studio-brain";
import { prisma } from "@/server/db";
export async function playChallenge(_: string, form: FormData) {
  const user = await requireStudyUser(),
    s = await dailyChallenge(user.id);
  if (form.get("day") !== s.day)
    return "A new study day has started. Refresh to open today’s challenge.";
  const key = { userId: user.id, day: s.day };
  if (!s.finishedAt && !s.startedAt)
    await prisma.brainSession.updateMany({
      where: { ...key, startedAt: null },
      data: { startedAt: new Date() },
    });
  else if (s.startedAt && !s.finishedAt) {
    if (s.kind === "Memory" && Date.now() - s.startedAt.getTime() < 8000)
      return "Finish reading the word sequence first.";
    const items = challengeItems(s);
    if (items.some((_, i) => !String(form.get("answer" + i) ?? "").trim()))
      return "Answer all three prompts to finish.";
    const correct = items.filter(
      (q, i) =>
        String(form.get("answer" + i))
          .trim()
          .toLowerCase() === q.answer,
    ).length;
    await prisma.brainSession.updateMany({
      where: { ...key, finishedAt: null, startedAt: { not: null } },
      data: { correct, finishedAt: new Date() },
    });
  }
  revalidatePath("/app/brain");
  return "";
}
