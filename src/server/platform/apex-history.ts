import { prisma } from "@/server/db";
import { apexReview } from "./apex";

export async function recentExamReview(userId:string, examId:string) {
  return apexReview(await prisma.examAttempt.findMany({
    where:{userId,examId,status:"SUBMITTED",submittedAt:{not:null}},
    orderBy:[{submittedAt:"desc"},{id:"desc"}],take:6,
    select:{topicBreakdown:true,correctCount:true,incorrectCount:true,unansweredCount:true,timeTakenSeconds:true}
  }));
}
