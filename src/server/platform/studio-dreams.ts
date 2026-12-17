import { cache } from "react";
import { cookies } from "next/headers";
import { prisma } from "@/server/db";
import { getRegistrationOptions } from "./public";
import { getCandidateExams } from "./candidate";
import { ACTIVE_EXAM_COOKIE } from "./cookies";
import { canonicalExamCode } from "@/shared/exam-directory";
import { startingPoints } from "@/shared/training-setup";
import { defaultPlan, goalTitle, type StudioPlan } from "@/shared/studio-plan";

export const getDreamBook = cache(async (userId: string) => {
  const [groups, targets, profile, stored, jar, preferences] = await Promise.all([
    getRegistrationOptions(),
    getCandidateExams(userId),
    prisma.studentProfile.findUnique({
      where: { userId },
      select: { examGoalCodes: true, targetExamId: true, focusDreamCode:true, trainingPreferences: true, trainingSetupCompletedAt:true },
    }),
    prisma.studyDream.findMany({ where: { userId }, orderBy: [{ createdAt: "asc" }, { code: "asc" }] }),
    cookies(),
    prisma.user.findUnique({where:{id:userId},select:{timezone:true}}),
  ]);
  const options = groups.flatMap((group) =>
    group.exams.map((exam) => {
      const activeTarget = targets.find(t => canonicalExamCode(t.code) === canonicalExamCode(exam.code));
      return ({
      ...exam,
      ...(activeTarget && exam.guideOnly ? {id:activeTarget.examId,guideOnly:false,dailyTestMinutes:activeTarget.dailyTestMinutes,parts:exam.parts.length ? exam.parts : activeTarget.parts.map(p=>({...p,sectionNames:p.sections.map(s=>s.name)}))} : {}),
      category: group.slug,
      categoryName: group.name,
    }); }),
  );
  const saved = new Set(profile?.examGoalCodes.map(canonicalExamCode));
  const dreams = options.flatMap((exam) => {
    const code = canonicalExamCode(exam.code);
    const row = stored.find((d) => d.code === code);
    const target = targets.find((t) => t.examId === exam.id);
    if (row?.archived || (!row && !target && !saved.has(code))) return [];
    const plan = row?.plan
      ? { ...defaultPlan(target?.dailyMinutes), ...(row.plan as unknown as StudioPlan) }
      : target
        ? defaultPlan(target.dailyMinutes)
        : null;
    return [
      {
        code,
        exam,
        target,
        plan,
        waitingForResult: row?.waitingForResult ?? false,
        priorAttempt: row?.priorAttempt,
        title:
          row?.aspiration ||
          goalTitle(exam.category, exam.shortName || exam.name),
        level: target?.level ?? row?.level ?? "INTERMEDIATE",
        date:
          target?.targetExamDate?.toISOString().slice(0, 10) ??
          row?.targetDate?.toISOString().slice(0, 10) ??
          "",
        year: target?.targetYear,
      },
    ];
  });
  // Registration choices retain their saved order. Older target-only records
  // precede dreams added later, even if the catalogue lists those exams first.
  const storedCodes = new Set(stored.map(row => canonicalExamCode(row.code)));
  const ordered = new Set([
    ...saved,
    ...targets.map(target => canonicalExamCode(target.code)).filter(code => !storedCodes.has(code)),
    ...storedCodes,
  ]);
  const positions = new Map([...ordered].map((code, index) => [code, index]));
  dreams.sort((a, b) => (positions.get(a.code) ?? Infinity) - (positions.get(b.code) ?? Infinity));
  const chosen = jar.get(ACTIVE_EXAM_COOKIE)?.value;
  const active =
    dreams.find((d) => d.code === profile?.focusDreamCode) ??
    dreams.find((d) => chosen && d.code === canonicalExamCode(chosen)) ??
    dreams.find((d) => d.exam.id === profile?.targetExamId && !d.waitingForResult) ??
    dreams.find((d) => !d.waitingForResult) ??
    dreams[0] ??
    null;
  const preferencesJson = profile?.trainingPreferences;
  const startingPoint = preferencesJson && typeof preferencesJson === "object" && !Array.isArray(preferencesJson)
    ? startingPoints.find(value => value === preferencesJson.startingPoint) : undefined;
  return {
    startingPoint,
    personalizationVersion:profile?.trainingSetupCompletedAt?.toISOString() ?? null,
    dreams,
    active,
    options,
    timezone: preferences?.timezone || "Asia/Kolkata",
  };
});
