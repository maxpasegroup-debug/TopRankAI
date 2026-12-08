import { findRegistrationExam } from "@/shared/exam-directory";
import { prisma } from "@/server/db";
import { ExamPlanEditor } from "@/components/platform/app/ExamPlanEditor";
import { requireAuth } from "@/server/auth/session";
import { getCandidateExams } from "@/server/platform/candidate";
import { getRegistrationOptions } from "@/server/platform/public";

export const dynamic = "force-dynamic";
export const metadata = { title: "My exams" };

export default async function ExamPlanPage({ searchParams }: { searchParams: Promise<{ exam?: string }> }) {
  const user = await requireAuth();
  const [exams, groups, profile] = await Promise.all([getCandidateExams(user.id), getRegistrationOptions(),
    prisma.studentProfile.findUnique({ where: { userId: user.id }, select: { examGoalCodes: true } }),
  ]);
  const requested = findRegistrationExam(groups, (await searchParams).exam);
  const goals = groups.flatMap(group => group.exams).filter(exam => profile?.examGoalCodes.includes(exam.code) && !exams.some(target => target.examId === exam.id));

  return (
    <>
      <div className="tp-page-head">
        <div>
          <div className="tp-eyebrow">Preparation plan</div>
          <h1>My exams</h1>
          <p>Keep more than one pathway if you are preparing in parallel. Every exam keeps its own level, target year and daily time.</p>
        </div>
      </div>

      <ExamPlanEditor
        groups={groups}
        initialSearch={requested?.shortName ?? requested?.name}
        currentYear={new Date().getFullYear()}
        initial={[...exams.map((exam) => ({
          examId: exam.examId,
          examName: exam.name,
          partCodes: exam.parts.map(part => part.code),
          level: exam.level,
          targetYear: exam.targetYear,
          dailyMinutes: exam.dailyMinutes,
        })), ...goals.map(exam => ({
          examId: exam.id, examName: exam.name, partCodes: exam.parts.map(paper => paper.code),
          level: "INTERMEDIATE" as const, targetYear: new Date().getFullYear() + 1, dailyMinutes: 45,
        }))]}
      />
    </>
  );
}
