"use server";
import { savedScheduleConflict } from "@/server/platform/schedule-conflicts";
import { StudyMessage } from "@/server/platform/public-message";
import { futureDate } from "@/server/platform/validation";
import { z } from "zod";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/server/db";
import { requireAuth } from "@/server/auth/session";
import { assertStudent } from "@/server/student/service";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { activateDirectoryDream } from "@/server/platform/directory-training";
import { lockAccount } from "@/server/platform/training-wallet";
import { ACTIVE_EXAM_COOKIE } from "@/server/platform/cookies";
import { canonicalExamCode } from "@/shared/exam-directory";
import { isPaid, planForSubscription } from "@/shared/plans";
import { selectedPapers } from "@/shared/paper-choices";
import { levels, goalTitle } from "@/shared/studio-plan";
import { startingPoints, intensities, priorExperiences, confidenceLevels, type SetupAnswers } from "@/shared/training-setup";
import { MAX_STORED_PAPERS } from "@/shared/daily-workload";
import { profileOf } from "@/shared/discovery";
import { jsonValue } from "@/server/platform/discovery";

const schema = z.object({
  startingPoint: z.enum(startingPoints), intensity: z.enum(intensities), firstExam: z.string().min(1),
  routines: z.array(z.object({
    code: z.string().min(1), date:z.iso.date(), priorAttempt:z.discriminatedUnion("kind",[
      z.object({kind:z.literal("first"),confidence:z.enum(confidenceLevels)}).strict(),
      z.object({kind:z.literal("returning"),confidence:z.enum(confidenceLevels),experience:z.enum(priorExperiences),rank:z.number().int().positive().max(2147483647).nullable()}).strict(),
    ]), level: z.enum(levels), minutes: z.number().int().min(15).max(1440),
    papers: z.number().int().min(1).max(MAX_STORED_PAPERS), start: z.number().int().min(0).max(1439), gap: z.number().int().min(5).max(1440).default(45),
  })).min(1).max(250),
});

export async function finishTrainingSetup(raw: SetupAnswers, editingProfile = false, expectedVersion:string|null=null) {
  const user = await requireAuth();
  assertStudent(user);
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return "Choose a target date at least 7 days from today and check your daily routine.";
  const { firstExam, routines, intensity, startingPoint } = parsed.data;
  const book = await getDreamBook(user.id);
  const options = new Map(book.options.map(exam => [canonicalExamCode(exam.code), exam]));
  const dreams = new Map(book.dreams.map(d => [d.code, d]));
  const codes = new Set(routines.map(r => r.code));
  if (routines.some(r => r.date !== dreams.get(r.code)?.date && !futureDate.safeParse(r.date).success))
    return "Choose a new target date at least seven days ahead.";
  const first = options.get(firstExam);
  if (!first || !codes.has(firstExam) || codes.size !== routines.length ||
      book.dreams.some(d => !d.waitingForResult && !codes.has(d.code)) ||
      routines.some(r => !options.has(r.code) || (!dreams.has(r.code) && (r.code !== firstExam || book.dreams.some(d => !d.waitingForResult && !d.exam.guideOnly)))))
    return "Your Dream Book has changed. Refresh this page to review your exams.";
  const selected = routines.find(r => r.code === firstExam)!;
  const result = await prisma.$transaction(async tx => {
    await lockAccount(tx, user.id);
    const tier = planForSubscription(await tx.subscription.findUnique({ where: { userId: user.id } }));
    if (!isPaid(tier)) return "Your subscription is no longer active. Refresh to open your wallet.";
    const profile = await tx.studentProfile.findUnique({ where: { userId: user.id }, select: { trainingSetupCompletedAt: true, examGoalCodes: true, assessmentProfile:true } });
    if (editingProfile && (profile?.trainingSetupCompletedAt?.toISOString() ?? null)!==expectedVersion)
      return "Your preferences changed in another tab. Refresh to see the latest answers.";
    if (profile?.trainingSetupCompletedAt && !editingProfile) return null;
    const assessment=profileOf(profile?.assessmentProfile);
    for (const routine of routines) {
      const exam = options.get(routine.code)!;
      const dream = dreams.get(routine.code);
      // A deliberate profile edit supersedes an older check-in for this exam only.
      const previous=dream?.priorAttempt as {kind?:string;confidence?:string}|undefined;
      const check=assessment.exams[routine.code]?.answers;
      if(check && previous?.confidence!==routine.priorAttempt.confidence) check.confidence=routine.priorAttempt.confidence;
      if(check && previous?.kind!==routine.priorAttempt.kind){
        if(routine.priorAttempt.kind==="first") {
          check.attempt="First attempt";
          delete check.score;
        } else if(check.attempt==="First attempt") delete check.attempt;
      }
      const targetDate = new Date(routine.date);
      const targetYear = targetDate.getUTCFullYear();
      const fields = {
        targetDate, priorAttempt:routine.priorAttempt,
        level: routine.level,
        plan: { minutes: routine.minutes, intensity, subjects: dream?.plan?.subjects ?? [], preferredStartMinutes:routine.start, preferredPapers:routine.papers, paperGapMinutes:routine.gap },
      };
      await tx.studyDream.upsert({
        where: { userId_code: { userId: user.id, code: routine.code } },
        update: { ...fields, archived: false },
        create: { ...fields, userId: user.id, code: routine.code, aspiration: dream?.title ?? goalTitle(exam.category, exam.shortName || exam.name) },
      });
      if (exam.guideOnly) {
        await activateDirectoryDream(tx,user.id,routine.code,{level:routine.level,date:targetDate,count:routine.papers,start:routine.start,gap:routine.gap,minutes:routine.minutes});
        continue;
      }
      const settings = { targetExamDate:targetDate, preparationLevel: routine.level, dailyStartMinutes: routine.start, paperGapMinutes:routine.gap, dailyMinutes: routine.minutes, dailyPaperCount: routine.papers };
      if (dream?.target?.targetYear === targetYear) {
        const changed = await tx.candidateExamTarget.updateMany({
          where: { id: dream.target.targetId, userId: user.id, active: true }, data: settings,
        });
        if (!changed.count) throw new Error("Exam changed during setup");
      } else {
        await tx.candidateExamTarget.updateMany({where:{userId:user.id,examId:exam.id,active:true,targetYear:{not:targetYear}},data:{active:false}});
        const key = { userId: user.id, examId: exam.id, targetYear };
        const parts = dream?.target?.parts.map(paper => paper.code) ?? selectedPapers(exam.code, exam.parts, {}).map(paper => paper.code);
        await tx.candidateExamTarget.upsert({ where: { userId_examId_targetYear: key },
          update: { ...settings, active: true }, create: { ...key, ...settings, examParts: parts, examPart: parts[0] ?? null } });
      }
    }
    const conflict = await savedScheduleConflict(tx,user.id);
    if (conflict) throw new StudyMessage(conflict);
    const settings = { focusDreamCode:first.code, targetExamId: first.guideOnly ? null : first.id, dailyStudyMins: selected.minutes, trainingSetupCompletedAt: new Date(),
      assessmentProfile:jsonValue(assessment), trainingPreferences: { startingPoint, intensity }, examGoalCodes: [...new Set([...(profile?.examGoalCodes ?? []), ...codes])] };
    await tx.studentProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...settings }, update: settings });
    await tx.user.update({ where: { id: user.id }, data: { dailyStudyMinutes: selected.minutes } });
    return first.code;
  }, { timeout: 20000 }).catch(error=>{if(error instanceof StudyMessage) return error.message; throw error;});
  if (result !== null && result !== first.code) return result;
  if (result) (await cookies()).set(ACTIVE_EXAM_COOKIE, result, { path: "/", sameSite: "lax", maxAge: 31536000 });
  revalidatePath("/app", "layout");
  redirect(editingProfile ? "/app/profile" : "/app/training#daily-exam");
}
