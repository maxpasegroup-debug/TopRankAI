"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAuth } from "@/server/auth/session";
import { assertStudent } from "@/server/student/service";
import { prisma } from "@/server/db";
import { lockAccount } from "@/server/platform/training-wallet";
import { requireStudyUser } from "@/server/platform/study-access";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { checkHref, resultOf } from "@/server/platform/learning-check";

export async function finishCorrection(form:FormData) {
  const user=await requireAuth();
  assertStudent(user);
  const row = await prisma.learningCheck.findFirst({where:{userId:user.id,id:String(form.get("id")),submittedAt:{not:null}}});
  if (!row) redirect("/app");
  await prisma.learningCheck.updateMany({where:{id:row.id,userId:user.id,reviewedAt:null},data:{reviewedAt:new Date()}});
  revalidatePath("/app","layout");
  redirect(checkHref(row.scope));
}

export async function reviewPaperForRetest(form:FormData) {
  const user=await requireStudyUser();
  const paperId=String(form.get("paper"));
  const attempt=await prisma.examAttempt.findFirst({where:{userId:user.id,dailyExamId:paperId,status:"SUBMITTED",dailyExam:{slot:{gte:0,lt:1000}}},
    select:{id:true,examId:true,topicBreakdown:true,subjectBreakdown:true,correctCount:true,incorrectCount:true,unansweredCount:true}});
  if (!attempt) redirect("/app/training");
  const book=await getDreamBook(user.id);
  const dream=book.dreams.find(d=>d.exam.id===attempt.examId);
  if (!dream) redirect("/app/dream-book");
  const scope=dream.code;
  const measures=(value:unknown)=>Object.entries((value ?? {}) as Record<string,{correct:number;incorrect:number;unanswered:number}>)
    .map(([name,row])=>({name,correct:row.correct,total:row.correct+row.incorrect+row.unanswered}))
    .filter(m=>m.total>0).sort((a,b)=>a.correct/a.total-b.correct/b.total || b.total-a.total);
  const topics=measures(attempt.topicBreakdown).filter(m=>m.name!=="Unmapped topic");
  const subjects=measures(attempt.subjectBreakdown);
  const missedTopic=topics.find(t=>t.correct<t.total);
  const focus=missedTopic ?? subjects.find(s=>s.correct<s.total);
  if (!focus) redirect(checkHref(scope));
  await prisma.$transaction(async tx=>{
    await lockAccount(tx,user.id);
    const last=await tx.learningCheck.findFirst({where:{userId:user.id,scope},orderBy:{startedAt:"desc"}});
    if(!last?.submittedAt || last.kind==="PAPER_REVIEW" || last.kind==="REASSESSMENT" && !last.reviewedAt && resultOf(last)?.focus) return;
    const result={correct:attempt.correctCount,total:attempt.correctCount+attempt.incorrectCount+attempt.unansweredCount,
      subjects,topics,focus:focus.name,focusField:missedTopic ? "topic" : "subject",sourcePaper:paperId};
    const now=new Date();
    await tx.learningCheck.upsert({where:{id:"paper-correction-"+attempt.id},update:{},create:{id:"paper-correction-"+attempt.id,userId:user.id,scope,
      items:[],answers:[],kind:"PAPER_REVIEW",result,submittedAt:now,reviewedAt:now}});
  });
  revalidatePath("/app","layout");
  redirect(checkHref(scope));
}
