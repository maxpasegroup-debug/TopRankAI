"use server";
import { earliestExamDate, targetDateHint } from "@/shared/exam-target-date";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuth } from "@/server/auth/session";
import { assertStudent } from "@/server/student/service";
import { prisma } from "@/server/db";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { activateDirectoryDream } from "@/server/platform/directory-training";
import { todayDate } from "@/server/platform/utils";
import { lockAccount } from "@/server/platform/training-wallet";
import { ACTIVE_EXAM_COOKIE } from "@/server/platform/cookies";
import { canonicalExamCode } from "@/shared/exam-directory";
import { isPaid, planForSubscription } from "@/shared/plans";
import { includedPapers, MAX_DAILY_PAPERS, validPaperGap } from "@/shared/daily-workload";
import { defaultPlan, levels, sessionMinutes } from "@/shared/studio-plan";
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
export async function setCurrentDream(code: string) {
  const user = await learner(),
    book = await getDreamBook(user.id);
  const dream = book.dreams.find((d) => d.code === code);
  if (!dream)
    return { ok: false, message: "This dream is no longer in your book." };
  if (dream.target)
    await prisma.studentProfile.updateMany({
      where: { userId: user.id },
      data: { targetExamId: dream.target.examId },
    });
  await focus(dream.exam.code);
  return {
    ok: true,
    message: "Switched to " + (dream.exam.shortName || dream.exam.name),
  };
}
export async function chooseDream(form: FormData) {
  const result = await setCurrentDream(String(form.get("code")));
  if (!result.ok) redirect("/app/dream-book");
  const source = form.get("source");
  if (form.get("to") === "/app/training" && typeof source === "string" && source) redirect("/app/training?source=" + encodeURIComponent(source));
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
  if (date && date < earliestExamDate()) return targetDateHint;
  const targetDate = date ? new Date(date + "T00:00:00Z") : null;
  const editingPlan = form.get("plan") === "yes";
  const schema = z.object({
    minutes: z.coerce.number().int().min(15).max(720),
    intensity: z.enum(["Light", "Balanced", "Focused"]),
    subjects: z.array(z.string()).max(40),
  });
  const input = schema.safeParse({
    minutes: form.get("minutes"),
    intensity: form.get("intensity"),
    subjects: form.getAll("subjects"),
  });
  if (editingPlan && (!input.success || exam.guideOnly))
    return "Choose a supported practice exam and a daily workload.";
  const plan = editingPlan && input.success ? input.data : null;
  if (
    plan &&
    (sessionMinutes(plan, exam.dailyTestMinutes) > plan.minutes ||
      plan.subjects.some((s) => !exam.subjectNames.includes(s)))
  )
    return "Adjust the subjects or daily revision time to fit this plan.";
  const editingParts =
    !exam.guideOnly && (editingPlan || form.get("paperChoices") === "yes");
  const selectedParts = editingParts
    ? validPaperCodes(exam.code, exam.parts, {
        partCodes: form.getAll("part").map(String),
      })
    : null;
  if (editingParts && !selectedParts)
    return "Choose valid papers for this exam.";
  const count = Number(form.get("papers"));
  const start = Number(form.get("start"));
  const gap = Number(form.get("gap") ?? dream?.target?.paperGapMinutes ?? dream?.plan?.paperGapMinutes ?? 45);
  if (!validPaperGap(gap)) return "Choose a gap between 5 and 1440 minutes.";
  if (
    (!Number.isInteger(count) ||
      count < 1 ||
      count > MAX_DAILY_PAPERS ||
      !Number.isInteger(start) ||
      start < 0 ||
      start > 1439)
  )
    return "Choose a valid daily paper count and start time.";
  const problem = await prisma.$transaction(async (tx) => {
    await lockAccount(tx, user.id);
    {
      const subscription = await tx.subscription.findUnique({
        where: { userId: user.id },
      });
      const tier = planForSubscription(subscription);
      const limit = isPaid(tier)
        ? tier.limits.dailyPapers
        : Math.min(tier.limits.dailyPapers, includedPapers(level.data));
      if (count > limit)
        return (
          "Your current plan and level allow up to " +
          limit +
          " papers per day."
        );
    }
    const fields = {
      aspiration: title,
      level: level.data,
      targetDate,
      archived: false,
      ...(exam.guideOnly ? {plan:{...(dream?.plan ?? defaultPlan()), preferredPapers:count, preferredStartMinutes:start, paperGapMinutes:gap}} : plan ? { plan } : {}),
    };
    await tx.studyDream.upsert({
      where: { userId_code: { userId: user.id, code } },
      create: { userId: user.id, code, ...fields },
      update: fields,
    });
    if (exam.guideOnly) await activateDirectoryDream(tx,user.id,code,{level:level.data,date:targetDate,count,start,gap,minutes:dream?.plan?.minutes ?? 45});
    if (!exam.guideOnly) {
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
        dailyStartMinutes: start,
        paperGapMinutes: gap,
        dailyPaperCount: count,
        examParts: parts,
        examPart: parts[0] ?? null,
      };
      if(current && (current.preparationLevel!==data.preparationLevel || current.dailyStartMinutes!==start || current.paperGapMinutes!==gap || current.dailyPaperCount!==count || current.targetYear!==year || parts.join("/")!==current.examParts.join("/"))) {
        const unused={userId:user.id,examId:exam.id,scheduledDate:todayDate(),slot:{gte:0,lt:1000},status:"SCHEDULED" as const,attempt:null};
        const rows=(await tx.dailyExam.findMany({where:unused,select:{id:true,configSnapshot:true}}))
          .filter(row=>!(row.configSnapshot && typeof row.configSnapshot==="object" && "preparationPaid" in row.configSnapshot && row.configSnapshot.preparationPaid===true));
        if(rows.length) {
          await tx.notification.deleteMany({where:{userId:user.id,id:{in:rows.map(r=>"paper-ready-"+r.id)}}});
          await tx.dailyExam.deleteMany({where:{...unused,id:{in:rows.map(row=>row.id)}}});
        }
      }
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
    return null;
  });
  if (problem) return problem;
  if (!book.active) await focus(exam.code);
  else revalidatePath("/app", "layout");
  return "";
}

export async function removeDream(code: string) {
  const user = await learner();
  const book = await getDreamBook(user.id);
  const dream = book.dreams.find((d) => d.code === code);
  if (!dream)
    return { ok: false, message: "This dream has already been removed." };
  await prisma.$transaction(async (tx) => {
    await lockAccount(tx, user.id);
    await tx.studyDream.deleteMany({ where: { userId: user.id, code } });
    if (!dream.exam.guideOnly) {
      await tx.candidateExamTarget.updateMany({
        where: { userId: user.id, examId: dream.exam.id, active: true },
        data: { active: false },
      });
    }
    const profile = await tx.studentProfile.findUnique({
      where: { userId: user.id },
      select: { examGoalCodes: true, targetExamId: true },
    });
    if (profile) {
      const next = await tx.candidateExamTarget.findFirst({
        where: { userId: user.id, active: true },
        orderBy: { createdAt: "asc" },
        select: { examId: true },
      });
      await tx.studentProfile.update({
        where: { userId: user.id },
        data: {
          examGoalCodes: profile.examGoalCodes.filter(
            (id) => canonicalExamCode(id) !== code,
          ),
          ...(profile.targetExamId === dream.exam.id
            ? { targetExamId: next?.examId ?? null }
            : {}),
        },
      });
    }
  });
  if (book.active?.code === code)
    await focus(book.dreams.find((d) => d.code !== code)?.exam.code ?? "");
  revalidatePath("/app", "layout");
  return { ok: true, message: "Dream removed." };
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

export async function dreamEditorData() {
  const user = await learner();
  const [book, subscription] = await Promise.all([
    getDreamBook(user.id),
    prisma.subscription.findUnique({ where: { userId: user.id } }),
  ]);
  const tier = planForSubscription(subscription);
  return { book, cap: tier.limits.dailyPapers, paid: isPaid(tier) };
}
