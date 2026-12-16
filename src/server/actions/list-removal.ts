"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuth } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { requireStudyUser } from "@/server/platform/study-access";
import { lockAccount } from "@/server/platform/training-wallet";

const selection = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("selected"), ids: z.array(z.string().min(1).max(200)).min(1).max(60) }).strict(),
  z.object({ mode: z.literal("all") }).strict(),
]);
export type ListSelection = z.infer<typeof selection>;

export async function clearNotifications(input: ListSelection) {
  const user = await requireAuth();
  const choice = selection.parse(input);
  const result = await prisma.notification.updateMany({
    where: { userId: user.id, dismissedAt: null, ...(choice.mode === "selected" && { id: { in: choice.ids } }) },
    data: { dismissedAt: new Date() },
  });
  revalidatePath("/app", "layout");
  return result.count;
}

export async function removeExamNotes(examId: string, input: ListSelection) {
  const user = await requireStudyUser();
  z.string().min(1).max(200).parse(examId);
  const choice = selection.parse(input);
  const result = await prisma.$transaction(async tx => {
    await lockAccount(tx, user.id);
    return tx.learnerExamNote.deleteMany({
      where: { userId: user.id, examId, ...(choice.mode === "selected" && { id: { in: choice.ids } }) },
    });
  });
  revalidatePath("/app", "layout");
  return result.count;
}
