"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuth } from "@/server/auth/session";
import { assertStudent } from "@/server/student/service";
import { prisma } from "@/server/db";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { lockAccount } from "@/server/platform/training-wallet";
import { ACTIVE_EXAM_COOKIE } from "@/server/platform/cookies";
import { canonicalExamCode } from "@/shared/exam-directory";
import { levels, sessionMinutes } from "@/shared/studio-plan";
import { selectedPapers, validPaperCodes } from "@/shared/paper-choices";

async function learner() {
  const user = await requireAuth();
  assertStudent(user);
  return user;
}
async function focus(code: string) {
  (await cookies()).set(ACTIVE_EXAM_COOKIE, code, {
    path: "/",
    sameSite: "lax",
    maxAge: 31536000,
  });
  revalidatePath("/app", "layout");
}
export async function chooseDream(form: FormData) {
  const user = await learner(),
    book = await getDreamBook(user.id);
  const dream = book.dreams.find((d) => d.code === form.get("code"));
  if (!dream) redirect("/app/dream-book");
  if (dream.target)
    await prisma.studentProfile.updateMany({
      where: { userId: user.id },
      data: { targetExamId: dream.target.examId },
    });
  await focus(dream.exam.code);
  redirect(
    ["/app", "/app/training", "/app/evolution", "/app/rank"].includes(
      String(form.get("to")),
    )
      ? String(form.get("to"))
      : "/app/dream-book",
  );
}
export async function saveDream(_: string, form: FormData) {
  const user = await learner(),
    book = await getDreamBook(user.id);
  const exam = book.options.find(
    (e) => canonicalExamCode(e.code) === form.get("code"),
  );
  if (!exam) return "Choose an exam in the catalogue.";
  const code = canonicalExamCode(exam.code),
    dream = book.dreams.find((d) => d.code === code);
  const title = String(form.get("title") ?? "").trim(),
    date = String(form.get("date") ?? "");
  const level = z.enum(levels).safeParse(form.get("level"));
  if (
    !level.success ||
    title.length < 2 ||
    title.length > 120 ||
    (date && !z.iso.date().safeParse(date).success)
  )
    return "Enter an aspiration, preparation level and a valid target date.";
  const targetDate = date ? new Date(date + "T00:00:00Z") : null;
  const editingPlan = form.get("plan") === "yes";
  const schema = z.object({
    days: z.array(z.coerce.number().int().min(0).max(6)).min(1).max(7),
    minutes: z.coerce.number().int().min(15).max(720),
    frequency: z.coerce.number().int().min(1).max(7),
    intensity: z.enum(["Light", "Balanced", "Focused"]),
    subjects: z.array(z.string()).max(40),
  });
  const input = schema.safeParse({
    days: [...new Set(form.getAll("days"))],
    minutes: form.get("minutes"),
    frequency: form.get("frequency"),
    intensity: form.get("intensity"),
    subjects: form.getAll("subjects"),
  });
  if (editingPlan && (!input.success || exam.guideOnly))
    return "Choose a supported practice exam, study days and a weekly workload.";
  const plan = editingPlan && input.success ? input.data : null;
  if (
    plan &&
    (plan.frequency > plan.days.length ||
      sessionMinutes(plan, exam.dailyTestMinutes) > plan.minutes ||
      plan.subjects.some((s) => !exam.subjectNames.includes(s)))
  )
    return "Adjust the practice frequency, subjects or daily time to fit this plan.";
  const selectedParts = editingPlan
    ? validPaperCodes(exam.code, exam.parts, {
        partCodes: form.getAll("part").map(String),
      })
    : null;
  if (editingPlan && !selectedParts)
    return "Choose valid papers for this exam.";
  await prisma.$transaction(async (tx) => {
    await lockAccount(tx, user.id);
    const fields = {
      aspiration: title,
      level: level.data,
      targetDate,
      archived: false,
      ...(plan ? { plan } : {}),
    };
    const stored = await tx.studyDream.upsert({
      where: { userId_code: { userId: user.id, code } },
      create: { userId: user.id, code, ...fields },
      update: fields,
    });
    if (!exam.guideOnly && (stored.plan || dream?.target)) {
      const year =
        targetDate?.getUTCFullYear() ??
        dream?.year ??
        new Date().getUTCFullYear() + 1;
      const current = await tx.candidateExamTarget.findFirst({
        where: { userId: user.id, examId: exam.id, active: true },
        orderBy: { createdAt: "asc" },
      });
      const parts =
        selectedParts ??
        selectedPapers(exam.code, exam.parts, {
          partCodes: current?.examParts.length ? current.examParts : undefined,
        }).map((p) => p.code);
      const data = {
        active: true,
        preparationLevel: level.data,
        targetExamDate: targetDate,
        dailyMinutes: plan?.minutes ?? current?.dailyMinutes ?? 45,
        ...(current
          ? {
              dailyStartMinutes: current.dailyStartMinutes,
              dailyPaperCount: current.dailyPaperCount,
            }
          : {}),
        examParts: parts,
        examPart: parts[0] ?? null,
      };
      await tx.candidateExamTarget.updateMany({
        where: {
          userId: user.id,
          examId: exam.id,
          active: true,
          targetYear: { not: year },
        },
        data: { active: false },
      });
      await tx.candidateExamTarget.upsert({
        where: {
          userId_examId_targetYear: {
            userId: user.id,
            examId: exam.id,
            targetYear: year,
          },
        },
        create: { ...data, userId: user.id, examId: exam.id, targetYear: year },
        update: data,
      });
    }
  });
  await focus(exam.code);
  redirect(
    plan ? "/app/training" : "/app/dream-book?goal=" + encodeURIComponent(code),
  );
}
export async function archiveDream(form: FormData) {
  const user = await learner(),
    book = await getDreamBook(user.id),
    dream = book.dreams.find((d) => d.code === form.get("code"));
  if (!dream) return;
  await prisma.$transaction(async (tx) => {
    await lockAccount(tx, user.id);
    await tx.studyDream.upsert({
      where: { userId_code: { userId: user.id, code: dream.code } },
      create: {
        userId: user.id,
        code: dream.code,
        aspiration: dream.title,
        archived: true,
        level: dream.level,
      },
      update: { archived: true },
    });
    if (!dream.exam.guideOnly)
      await tx.candidateExamTarget.updateMany({
        where: { userId: user.id, examId: dream.exam.id },
        data: { active: false },
      });
  });
  const next = book.dreams.find((d) => d.code !== dream.code);
  if (book.active?.code === dream.code) await focus(next?.exam.code ?? "");
  revalidatePath("/app", "layout");
  redirect("/app/dream-book");
}

export async function enterRankChallenge(form: FormData) {
  const user = await learner();
  const { requireStudyAccess } = await import("@/server/platform/study-access");
  await requireStudyAccess(user.id);
  const book = await getDreamBook(user.id),
    exam = book.active?.target;
  if (!exam) redirect("/app/dream-book");
  const mock = await prisma.mockExam.findFirst({
    where: {
      id: String(form.get("mock")),
      examId: exam.examId,
      status: "PUBLISHED",
      revealPolicy: "AFTER_SUBMISSION",
    },
    select: { id: true },
  });
  if (!mock) redirect("/app/rank");
  await prisma.studentProfile.update({
    where: { userId: user.id },
    data: { targetExamId: exam.examId },
  });
  redirect("/practice/mock-tests?mockId=" + encodeURIComponent(mock.id));
}
