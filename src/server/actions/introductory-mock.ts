"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAuth } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { assertStudent } from "@/server/student/service";
import { introMinutes, introQuestions } from "@/server/platform/intro-catalog";
import { getDreamBook } from "@/server/platform/studio-dreams";

export async function startIntroductoryMock(form: FormData) {
  const user = await requireAuth();
  assertStudent(user);
  const code = form.get("exam");
  const { dreams } = await getDreamBook(user.id);
  const dream = dreams.find(item => item.code === code);
  if (!dream) redirect("/app/intro?choose=1");
  const questions = introQuestions(dream.code, dream.exam.category);
  if (!questions.length) redirect("/app/intro?choose=1");
  // The primary key gives each account one sitting, even if two tabs start together.
  await prisma.introductoryMock.createMany({ skipDuplicates: true, data: [{
    userId: user.id, examCode: dream.code, examName: dream.exam.shortName || dream.exam.name,
    questions, answers: questions.map(() => -1), deadline: new Date(Date.now() + introMinutes * 60_000),
  }] });
  revalidatePath("/app/intro");
  redirect("/app/intro");
}

export async function recordIntroResponse(revision: number, position: number, choice: number) {
  const user = await requireAuth();
  assertStudent(user);
  if (![revision, position, choice].every(Number.isSafeInteger)) return { ok: false } as const;
  const row = await prisma.introductoryMock.findUnique({ where: { userId: user.id },
    select: { answers: true } });
  if (!row || position < 0 || position >= row.answers.length || choice < -1 || choice > 3) return { ok: false } as const;
  const answers = row.answers.slice();
  answers[position] = choice;
  const saved = await prisma.introductoryMock.updateMany({ where: {
    userId: user.id, revision, submittedAt: null, deadline: { gt: new Date() },
  }, data: { answers, revision: { increment: 1 } } });
  return { ok: saved.count === 1 } as const;
}

export async function submitIntroductoryMock() {
  const user = await requireAuth();
  assertStudent(user);
  const row = await prisma.introductoryMock.findUnique({ where: { userId: user.id }, select: { deadline: true } });
  if (row) await prisma.introductoryMock.updateMany({ where: { userId: user.id, submittedAt: null },
    data: { submittedAt: new Date(Math.min(Date.now(), row.deadline.getTime())) } });
  revalidatePath("/app/intro");
}
