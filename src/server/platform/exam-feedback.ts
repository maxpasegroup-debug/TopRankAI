import { prisma } from "@/server/db";
import { logger } from "@/server/logger";
import { fallbackFeedback, generateExamFeedback, type FeedbackInput } from "@/server/ai/tasks";
import { aiRoom } from "./ai-quota";
import { examGuidance } from "./exam-day";
import { canonicalExamCode } from "@/shared/exam-directory";

export function isExamFeedbackPending(feedback: unknown, submittedAt: Date | null) {
  return Boolean(
    feedback && typeof feedback === "object" && "source" in feedback && feedback.source === "PENDING"
    && submittedAt && Date.now() - submittedAt.getTime() < 60_000,
  );
}

export async function finishExamFeedback(attemptId: string, input: FeedbackInput, userId?: string) {
  let feedback = fallbackFeedback(input);
  let source = "DETERMINISTIC";
  try {
    if (userId) {
      // A quota read failure must not silently downgrade the report; only a
      // confirmed exhausted allowance skips the AI call.
      try {
        const room = await aiRoom(userId, "feedback");
        if (!room.allowed || room.allowance === 0) throw new Error("Monthly AI feedback allowance spent");
      } catch (error) {
        if (error instanceof Error && error.message.includes("allowance spent")) throw error;
        logger.warn({ attemptId }, "AI quota check failed; keeping the AI attempt");
      }
    }
    const [target,previous] = await Promise.all([
      prisma.candidateExamTarget.findFirst({where:{userId:input.userId,examId:input.examId,active:true},orderBy:{updatedAt:"desc"},select:{targetExamDate:true,dailyMinutes:true,exam:{select:{code:true}}}}),
      prisma.examAttempt.findMany({where:{userId:input.userId,examId:input.examId,status:"SUBMITTED",id:{not:attemptId}},orderBy:{submittedAt:"desc"},take:8,select:{correctCount:true,incorrectCount:true,unansweredCount:true,scorePercent:true}}),
    ]);
    const coaching=target?.exam?.code ? await examGuidance(input.userId,canonicalExamCode(target.exam.code),input.examId) : undefined;
    const result = await generateExamFeedback({...input,coaching,target:target?{date:target.targetExamDate?.toISOString().slice(0,10) ?? null,minutesPerDay:target.dailyMinutes,
      recentPapers:previous.map(x=>({correct:x.correctCount,missed:x.incorrectCount,unanswered:x.unansweredCount,score:Number(x.scorePercent)}))}:undefined});
    feedback = result.feedback;
    source = result.aiGenerated ? "AI" : "DETERMINISTIC";
  } catch {
    logger.warn({ attemptId }, "AI feedback failed; keeping deterministic feedback");
  }
  try {
    await prisma.examAttempt.update({
      where: { id: attemptId },
      data: { aiFeedback: { ...feedback, source } },
    });
  } catch {
    logger.warn({ attemptId }, "Feedback update failed; saved score and fallback remain available");
  }
}
