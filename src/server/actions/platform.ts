"use server";
import { savedScheduleConflict } from "@/server/platform/schedule-conflicts";
import { lockAccount, chargeActivity } from "@/server/platform/training-wallet";
import { evaRevision } from "@/server/ai/eva-policy";
import { checkFunding } from "@/server/ai/eva-spend";
import { publicMessage } from "@/server/platform/public-message";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { prisma } from "@/server/db";
import { requireAuth } from "@/server/auth/session";
import { suggestStudyPlan, type StudyPlanSuggestion } from "@/server/ai/tasks";
import { TrainingAllowanceError } from "@/server/platform/ai-quota";
import { withTrainingCredit } from "@/server/platform/credit-usage";
import { getCandidateExams, getSelectedExam } from "@/server/platform/candidate";
import { activeBlock, mergeBlock } from "@/server/platform/paper-clock";
import { ensureDailyExam, startDailyExam, submitDailyExam } from "@/server/platform/daily-exam";
import { getPlannerData } from "@/server/platform/insights";
import { markAllNotificationsRead, markNotificationRead } from "@/server/platform/notifications";
import { todayDate } from "@/server/platform/utils";
import { directoryDefaultParts, examPattern } from "@/server/platform/patterns";
import { activateDirectoryDream } from "@/server/platform/directory-training";
import { canonicalExamCode } from "@/shared/exam-directory";
import { examGuidance } from "@/server/platform/exam-day";
import { futureDate, profileUpdateSchema, attemptAnswerSchema, examSelectionSchema } from "@/server/platform/validation";
import { ACTIVE_EXAM_COOKIE } from "@/server/platform/cookies";
import { validPaperCount } from "@/shared/daily-workload";
import { targetWorkload } from "@/server/platform/target-workload";
import { isExamFeedbackPending } from "@/server/platform/exam-feedback";
import { ValidationApiError } from "@/server/api/errors";
import { choiceMessage, validPaperCodes } from "@/shared/paper-choices";
import { examGoalsSchema } from "@/server/platform/validation";
import { requireStudyUser, SubscriptionRequired } from "@/server/platform/study-access";
import { z } from "zod";

export type PlatformActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? { data?: undefined } : { data: T }))
  | { ok: false; message: string };

export async function setActiveExam(code: string) {
  const user = await requireAuth();
  const target = await prisma.candidateExamTarget.findFirst({
    where: { userId: user.id, active: true, exam: { code, active: true } },
    select: { examId: true },
  });
  if (!target) return { ok: false as const, message: "That exam is not in your plan." };
  const store = await cookies();
  const focus={focusDreamCode:canonicalExamCode(code),targetExamId:target.examId};
  await prisma.studentProfile.upsert({where:{userId:user.id},create:{userId:user.id,...focus},update:focus});
  store.set(ACTIVE_EXAM_COOKIE, code, { httpOnly: false, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  return { ok: true as const };
}

export async function prepareDailyExam(code: string, slot = 0) {
  const user = await requireAuth();
  try {
    const exam = await getSelectedExam(user.id, code);
    if (!exam || exam.code.toLowerCase() !== code.toLowerCase()) {
      return { ok: false as const, message: "That exam is not in your plan, so no new paper can be prepared for it. Add it again from My exams to resume." };
    }
    const dailyExam = await ensureDailyExam(user.id, exam, slot);
    return { ok: true as const, data: { id: dailyExam.id } };
  } catch (error) {
    if (error instanceof SubscriptionRequired) return { ok: false as const, paywall: true, message: error.message };
    return { ok: false as const, message: publicMessage(error, "Could not prepare the daily exam.") };
  }
}

export async function requestScheduledPaper(code: string, slot: number, day: string, key: string, quote: number, reviewed = false): Promise<PlatformActionResult> {
  const user = await requireAuth();
  try {
    const exam = await getSelectedExam(user.id, code);
    if (!exam || exam.code !== code || !Number.isSafeInteger(slot) || slot < 0) return { ok: false, message: "Choose an exam from your training plan." };
    const { purchasePaper } = await import("@/server/platform/paper-preparation");
    await purchasePaper(user.id, exam, slot, day, key, quote, reviewed);
    revalidatePath("/app", "layout");
    return { ok: true };
  } catch (error) {
    return { ok: false, message: publicMessage(error, "Could not reserve credits for your paper.") };
  }
}

export async function beginDailyExam(dailyExamId: string, confirmedCost?:number) {
  const user = await requireAuth();
  try {
    const attemptId = await startDailyExam(user.id, dailyExamId,confirmedCost);
    return { ok: true as const, data: { attemptId } };
  } catch (error) {
    if (error instanceof SubscriptionRequired) return { ok: false as const, paywall: true, message: error.message };
    return { ok: false as const, message: publicMessage(error, "Could not start the paper.") };
  }
}

export async function savePaperDraft(attemptId: string, revision: number, index: number, raw: unknown) {
  const user = await requireAuth();
  const parsed = attemptAnswerSchema.safeParse(raw);
  if (!parsed.success || !Number.isSafeInteger(revision) || !Number.isSafeInteger(index))
    return { ok: false as const, message: "This draft could not be read." };
  const attempt = await prisma.examAttempt.findFirst({ where: { id: attemptId, userId: user.id },
    select: { draftAnswers:true, deadline:true, dailyExam: { select: { questionIds: true, configSnapshot:true, durationMinutes:true } } } });
  const block = attempt && activeBlock(attempt.dailyExam, attempt.deadline);
  const ids = new Set(block?.ids ?? attempt?.dailyExam.questionIds);
  if (!attempt || index < 0 || index >= ids.size || parsed.data.some(a => !ids.has(a.questionId)) ||
    new Set(parsed.data.map(a => a.questionId)).size !== parsed.data.length)
    return { ok: false as const, message: "This draft does not match your paper." };
  const answered = parsed.data.filter(a => a.selected.length);
  if (answered.length) {
    const questions = await prisma.question.findMany({ where: { id: { in: answered.map(a => a.questionId) } },
      select: { id: true, type: true, options: { where: { active: true }, select: { id: true } } } });
    const types = new Map(questions.map(q => [q.id, q]));
    const invalid = answered.some(a => {
      const q = types.get(a.questionId);
      if (!q || (q.type !== "MULTIPLE_CHOICE" && a.selected.length !== 1)) return true;
      if (q.type==="WRITTEN") return false;
      if (q.type==="DRAWING") return a.selected[0].length>120;
      if (a.selected.some(value=>value.length>120)) return true;
      return q.type !== "NUMERICAL" && a.selected.some(id => !q.options.some(option => option.id === id));
    });
    for (const a of answered.filter(a=>types.get(a.questionId)?.type==="DRAWING")) {
      if (!await prisma.examDrawing.count({where:{id:a.selected[0],attemptId,questionId:a.questionId}}))
        return {ok:false as const,message:"Please attach your work again."};
    }
    if (invalid) return { ok: false as const, message: "One answer does not match the options on this paper. Reload to check your selection." };
  }
  const draftAnswers = mergeBlock(block,block ? attemptAnswerSchema.parse(attempt.draftAnswers) : [],parsed.data);
  if (!draftAnswers || (block && Date.now()>=block.end)) return {ok:false as const,message:"This section is over. Open the current section to continue."};
  const changed = await prisma.examAttempt.updateMany({
    where: { id: attemptId, userId: user.id, status: "IN_PROGRESS", reviewStartedAt:null, deadline: { gt: new Date() }, draftRevision: revision },
    data: { draftAnswers, draftRevision: { increment: 1 }, draftIndex: index + (block?.start ?? 0) },
  });
  if (!changed.count) return { ok: false as const, message: "The paper changed in another session or the timer ended. Reload to open the latest saved paper." };
  return { ok: true as const, revision: revision + 1 };
}

export async function submitExamAttempt(attemptId: string, answers: unknown, revision?: number) {
  const user = await requireAuth();
  const parsed = attemptAnswerSchema.safeParse(answers);
  if (!parsed.success) return { ok: false as const, message: "The submitted answers were not valid. Please reload the paper." };
  try {
    const result = await submitDailyExam(user.id, attemptId, parsed.data, revision);
    revalidatePath("/app", "layout");
    return { ok: true as const, data: { attemptId: result.attemptId } };
  } catch (error) {
    return { ok: false as const, message: publicMessage(error, "Could not submit the paper.") };
  }
}

export async function getExamFeedbackStatus(attemptId: string) {
  const user = await requireAuth();
  const attempt = await prisma.examAttempt.findFirst({
    where: { id: attemptId, userId: user.id, status: "SUBMITTED" },
    select: { aiFeedback: true, submittedAt: true },
  });
  return { pending: attempt ? isExamFeedbackPending(attempt.aiFeedback, attempt.submittedAt) : false };
}

export async function completeRevisionItem(id: string) {
  const user = await requireStudyUser();
  const item = await prisma.revisionQueue.findFirst({ where: { id, userId: user.id, status: "PENDING" } });
  if (!item) return { ok: false as const, message: "Revision item not found." };
  await prisma.revisionQueue.update({ where: { id: item.id }, data: { status: "COMPLETED", completedAt: new Date() } });
  const goals = await prisma.dailyGoal.findMany({ where: { userId: user.id, examId: item.examId, goalDate: todayDate(), type: "REVISION", completedAt: null } });
  for (const goal of goals) {
    const progress = Math.min(goal.target, goal.progress + 1);
    await prisma.dailyGoal.update({ where: { id: goal.id }, data: { progress, completedAt: progress >= goal.target ? new Date() : null } });
  }
  return { ok: true as const };
}

export async function dismissRevisionItem(id: string) {
  const user = await requireStudyUser();
  await prisma.revisionQueue.updateMany({ where: { id, userId: user.id, status: "PENDING" }, data: { status: "DISMISSED" } });
  return { ok: true as const };
}

export async function requestStudyPlan(code: string, confirmation?:string): Promise<PlatformActionResult<{ plan: StudyPlanSuggestion; aiGenerated: boolean }>> {
  if(evaRevision() && !confirmation?.match(/^plan\/1\/[0-9a-f-]{36}$/)) return {ok:false,message:"Confirm the one-credit plan first."};
  const user = await requireStudyUser();
  const exam = await getSelectedExam(user.id, code);
  if (!exam) return { ok: false, message: "Choose an exam first." };

  const [planner,coaching] = await Promise.all([
    getPlannerData(user.id, exam),examGuidance(user.id,canonicalExamCode(exam.code),exam.examId),
  ]);
  try {
    const generate = () => suggestStudyPlan({
      requestKey:confirmation,
      examName: exam.name,
      level: exam.level,
      daysToExam: planner.daysToExam,
      dailyMinutes: exam.dailyMinutes,
      weakTopics: [...new Set([...(coaching.apex?.priorities.map(t=>t.title) ?? []),...(coaching.focus?[coaching.focus]:[]),...planner.weakest.map((topic) => topic.title)])],
      coaching,
      userId: user.id,
      examId: exam.examId,
    });
    const result = evaRevision() ? await generate() : await withTrainingCredit(user.id,"plans",generate,r=>r.aiGenerated);
    if(evaRevision() && result.aiGenerated) await prisma.$transaction(async tx=>{
      await lockAccount(tx,user.id);
      await checkFunding(tx,user.id,confirmation!,1);
      await chargeActivity(tx,user.id,confirmation!,1);
    });
    return { ok: true, data: result };
  } catch (error) {
    return {ok:false, message:error instanceof TrainingAllowanceError ? error.message : "Could not prepare the plan."};
  }
}

export async function updateCandidateProfile(raw: unknown) {
  const user = await requireAuth();
  const parsed = profileUpdateSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false as const, message: issue?.message ?? "Check the profile details.", field: issue?.path.join(".") };
  }
  const input = parsed.data;
  try {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        name: input.name,
        dateOfBirth: new Date(`${input.dateOfBirth}T00:00:00.000Z`),
        gender: input.gender,
        state: input.state,
        city: input.city,
        education: input.education,
        preferredLanguage: input.preferredLanguage === "English" ? "en" : input.preferredLanguage,
        phone: input.phone || null,
        avatarUrl: input.avatarUrl || null,
        dailyStudyMinutes: input.dailyStudyMinutes,
        timezone: input.timezone,
      },
    });
    revalidatePath("/app", "layout");
    return { ok: true as const };
  } catch {
    return { ok: false as const, message: "Could not save the profile. The phone number may already be in use." };
  }
}

export async function saveDailyWorkload(targetId: string, count: number, startMinutes?: number) {
  const user = await requireStudyUser();
  const exam = (await getCandidateExams(user.id)).find((item) => item.targetId === targetId);
  const start = startMinutes ?? exam?.dailyStartMinutes ?? 480;
  if (!exam || !validPaperCount(count) || !Number.isInteger(start) || start < 0 || start > 1439) {
    return { ok: false, message: "Choose a valid number of daily papers and a start time." };
  }
  return prisma.$transaction(async (tx) => {
    await lockAccount(tx,user.id);
    const target = await tx.candidateExamTarget.findFirst({ where: { id: targetId, userId: user.id, active: true } });
    if (!target) return { ok: false, message: "Choose an active exam first." };
    const conflict=await savedScheduleConflict(tx,user.id,new Set([exam.code]),{targetId,count,startMinutes:start});
    if(conflict) return {ok:false,message:conflict};
    await tx.candidateExamTarget.update({
      where: { id: target.id },
      data: { dailyPaperCount: count, dailyStartMinutes: start },
    });
    return {
      ok: true,
      message: "Daily schedule saved.",
      data: { mockPayment: Boolean(exam.monthlyUntil), monthlyUntil: exam.monthlyUntil },
    };
  });
}

const targetListSchema = z.array(examSelectionSchema.transform(item => ({...item,targetYear:Number(item.targetDate.slice(0,4))}))).max(512);

export async function updateExamPlan(raw: unknown, goals?: string[], guideSelections?:unknown) {
  const user = await requireAuth();
  const savedGoals = examGoalsSchema.safeParse(goals ?? []);
  const guides = z.array(z.object({code:z.string(),date:futureDate,partCodes:z.array(z.string().min(1).max(80)).max(100).optional(),dailyMinutes:z.number().int().min(15).max(1440).optional(),level:z.enum(["BEGINNER","INTERMEDIATE","ADVANCED","EXTREME"])})).safeParse(guideSelections ?? []);
  if (!savedGoals.success || !guides.success || savedGoals.data.some(code=>!guides.data.some(g=>g.code===code)) || guides.data.some(g=>!savedGoals.data.includes(g.code))) return {ok:false as const,message:"Choose a target date for every saved exam."};
  for (const guide of guides.data) {
    if (!validPaperCodes(guide.code, directoryDefaultParts(guide.code), guide)) {
      return {ok:false as const,message:choiceMessage(guide.code)};
    }
  }
  const parsed = targetListSchema.safeParse(raw);
  if (!savedGoals.success || (parsed.success && !parsed.data.length && !savedGoals.data.length)) return { ok: false as const, message: "Choose at least one exam or goal." };
  if (!parsed.success) return { ok: false as const, message: "Choose at least one exam and a valid preparation level." };
  const exams = await prisma.exam.findMany({
    where: { id: { in: parsed.data.map((item) => item.examId) }, active: true },
    select: { id: true, code: true, name: true, configuration: { select: { sections: true } } },
  });
  if (exams.length !== parsed.data.length) return { ok: false as const, message: "One or more exams are unavailable." };
  const examById = new Map(exams.map((exam) => [exam.id, exam]));
  const partByExam = new Map<string, string[]>();
  for (const item of parsed.data) {
    const exam = examById.get(item.examId);
    if (!exam) return { ok: false as const, message: "One or more exams are unavailable." };
    const pattern = examPattern(exam.code, exam.configuration?.sections);
    const codes = validPaperCodes(exam.code, pattern?.parts ?? [], item);
    if (!codes) return { ok: false as const, message: `Choose valid papers for ${exam.name}.` };
    partByExam.set(item.examId, codes);
  }
  try {
    await prisma.$transaction(async (tx) => {
      await lockAccount(tx,user.id);
      await tx.candidateExamTarget.updateMany({ where: { userId: user.id, active: true, examId: { notIn: exams.map((exam) => exam.id) } }, data: { active: false } });
      for (const guide of guides.data) {
        const targetDate = new Date(guide.date);
        await tx.studyDream.upsert({where:{userId_code:{userId:user.id,code:guide.code}},create:{userId:user.id,code:guide.code,aspiration:"",level:guide.level,targetDate},update:{level:guide.level,targetDate,archived:false}});
        if (directoryDefaultParts(guide.code).length) {
          const prior = await tx.candidateExamTarget.findFirst({
            where:{userId:user.id,exam:{code:guide.code}}, orderBy:{updatedAt:"desc"},
            select:{dailyStartMinutes:true,paperGapMinutes:true,dailyPaperCount:true,dailyMinutes:true},
          });
          await activateDirectoryDream(tx,user.id,guide.code,{
            level:guide.level,date:targetDate,partCodes:guide.partCodes,
            minutes:guide.dailyMinutes??prior?.dailyMinutes??45,
            start:prior?.dailyStartMinutes??480,gap:prior?.paperGapMinutes??45,count:prior?.dailyPaperCount??1,
          });
        }
      }
      if (goals !== undefined) await tx.studentProfile.upsert({
        where: { userId: user.id }, update: { examGoalCodes: savedGoals.data },
        create: { userId: user.id, examGoalCodes: savedGoals.data },
      });
      for (const item of parsed.data) {
        const workload = await targetWorkload(tx, user.id, item.examId, item.level);
        const targetExamDate = new Date(item.targetDate);
        await tx.studyDream.updateMany({where:{userId:user.id,code:canonicalExamCode(examById.get(item.examId)!.code)},data:{targetDate:targetExamDate}});
        await tx.candidateExamTarget.updateMany({
          where: { userId: user.id, examId: item.examId, targetYear: { not: item.targetYear }, active: true }, data: { active: false },
        });
        await tx.candidateExamTarget.upsert({
          where: { userId_examId_targetYear: { userId: user.id, examId: item.examId, targetYear: item.targetYear } },
          update: { ...workload, targetExamDate, dailyMinutes: item.dailyMinutes, examPart: partByExam.get(item.examId)?.[0] ?? null, examParts: partByExam.get(item.examId) ?? [], active: true },
          create: { userId: user.id, examId: item.examId, targetYear: item.targetYear, targetExamDate, ...workload, dailyMinutes: item.dailyMinutes, examPart: partByExam.get(item.examId)?.[0] ?? null, examParts: partByExam.get(item.examId) ?? [], active: true },
        });
      }
    }, { timeout: 20_000 });
  } catch (error) {
    if (error instanceof ValidationApiError) return { ok: false as const, message: error.message };
    throw error;
  }
  // Removal has to be visible everywhere at once: the top-right switcher reads
  // the layout, and the active-exam cookie must not keep pointing at an exam
  // that is no longer in the plan (otherwise re-adding it would silently make
  // it active again instead of following the preserved state).
  const store = await cookies();
  const activeCode = store.get(ACTIVE_EXAM_COOKIE)?.value;
  if (activeCode) {
    const stillActive = await prisma.candidateExamTarget.findFirst({
      where: { userId: user.id, active: true, exam: { active: true, code: activeCode } },
      select: { id: true },
    });
    if (!stillActive) store.delete(ACTIVE_EXAM_COOKIE);
  }
  revalidatePath("/app", "layout");
  return { ok: true as const };
}

export async function readNotification(id: string) {
  const user = await requireAuth();
  await markNotificationRead(user.id, id);
  return { ok: true as const };
}

export async function readAllNotifications() {
  const user = await requireAuth();
  await markAllNotificationsRead(user.id);
  return { ok: true as const };
}
