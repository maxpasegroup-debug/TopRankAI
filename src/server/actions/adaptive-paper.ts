"use server";

import { requireAuth } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { activeBlock, adaptiveOrder } from "@/server/platform/paper-clock";
import { gradeAnswer } from "@/server/platform/daily-exam";
import { frozenQuestions } from "@/server/platform/frozen-paper";
import { attemptAnswerSchema } from "@/server/platform/validation";

export async function advanceAdaptiveItem(attemptId:string,questionId:string,revision:number) {
  const user=await requireAuth();
  if (!Number.isSafeInteger(revision)) return false;
  return prisma.$transaction(async tx=>{
    const attempt=await tx.examAttempt.findFirst({
      where:{id:attemptId,userId:user.id,exam:{code:"NATA"},status:"IN_PROGRESS",reviewStartedAt:null,draftRevision:revision},
      include:{dailyExam:true},
    });
    if (!attempt) return false;
    const paper=attempt.dailyExam;
    const block=activeBlock(paper,attempt.deadline);
    if (!block || block.final || block.ids.length!==1 || block.ids[0]!==questionId) return false;
    const questions=await frozenQuestions(paper,tx);
    const current=questions.find(q=>q.id===questionId);
    const answer=attemptAnswerSchema.parse(attempt.draftAnswers).find(a=>a.questionId===questionId);
    if (!current || !answer) return false;
    const order=adaptiveOrder(paper.questionIds,block.start,questions,gradeAnswer(current,answer.selected)==="CORRECT");
    // Discard unused seconds so time cannot be banked for later questions.
    const unused=block.end-Date.now();
    if (unused<=0) return false;
    const changed=await tx.examAttempt.updateMany({
      where:{id:attemptId,status:"IN_PROGRESS",draftRevision:revision,deadline:attempt.deadline,reviewStartedAt:null},
      data:{deadline:new Date(+attempt.deadline-unused),draftRevision:{increment:1},draftIndex:block.next},
    });
    if (!changed.count) return false;
    await tx.dailyExam.update({where:{id:paper.id},data:{questionIds:order}});
    return true;
  });
}
