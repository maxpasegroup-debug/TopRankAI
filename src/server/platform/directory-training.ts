import { prisma } from "@/server/db";
import type { Prisma, PreparationLevel } from "@/generated/prisma/client";
import { directoryRecords } from "@/data/exam-directory";
import { canonicalExamCode } from "@/shared/exam-directory";
import { readExamPattern } from "./patterns";
import { lockAccount } from "./training-wallet";

type Routine = { level:PreparationLevel; date:Date|null; count:number; start:number; gap:number; minutes:number };
export async function activateDirectoryDream(tx:Prisma.TransactionClient,userId:string,code:string,routine:Routine) {
  const entry=directoryRecords.find(record=>record.code===canonicalExamCode(code));
  if(!entry) return;
  const exam=await tx.exam.upsert({where:{code:entry.code},update:{},create:{code:entry.code,name:entry.name,officialUrl:entry.officialUrl,category:entry.category}});
  // Earlier directory imports archived their catalogue rows. A saved dream can
  // use that same identity for private training without publishing a listing.
  if (!exam.active) await tx.exam.update({where:{id:exam.id},data:{active:true,status:"DRAFT"}});
  const subjectCode="PRACTICE_"+entry.code;
  const subject=await tx.subject.upsert({where:{code:subjectCode},update:{},create:{code:subjectCode,slug:"practice-"+entry.code.toLowerCase(),name:entry.name,status:"PUBLISHED"}});
  await tx.examSubject.upsert({where:{examId_subjectId:{examId:exam.id,subjectId:subject.id}},update:{},create:{examId:exam.id,subjectId:subject.id}});
  const name=entry.code==="KERALA_PSC" ? "Degree-level common preliminary practice" : entry.name+" practice";
  const parts=[{code:"DAILY_PRACTICE",name,durationMinutes:15,totalQuestions:12,totalMarks:12,verified:false,sections:[{name,subjectCode,questionCount:12,mcqCount:12,marksPerQuestion:1,negativeMarks:0}]}];
  const configuration=await tx.examConfiguration.findUnique({where:{examId:exam.id},select:{sections:true}});
  if(!readExamPattern(configuration?.sections)) await tx.examConfiguration.upsert({where:{examId:exam.id},update:{dailyTestQuestions:12,dailyTestMinutes:15,sections:{parts}},create:{examId:exam.id,totalQuestions:12,durationMinutes:15,dailyTestQuestions:12,dailyTestMinutes:15,sections:{parts}}});
  const targetYear=routine.date?.getUTCFullYear() ?? new Date().getUTCFullYear()+1;
  const key={userId,examId:exam.id,targetYear};
  await tx.candidateExamTarget.upsert({where:{userId_examId_targetYear:key},update:{active:true,preparationLevel:routine.level,targetExamDate:routine.date,dailyPaperCount:routine.count,dailyStartMinutes:routine.start,paperGapMinutes:routine.gap,dailyMinutes:routine.minutes},create:{...key,preparationLevel:routine.level,targetExamDate:routine.date,dailyPaperCount:routine.count,dailyStartMinutes:routine.start,paperGapMinutes:routine.gap,dailyMinutes:routine.minutes}});
}

export async function restoreDirectoryTargets() {
  const learners=await prisma.studentProfile.findMany({where:{user:{subscription:{status:"ACTIVE",endsAt:{gt:new Date()}}}},select:{userId:true,examGoalCodes:true,user:{select:{dreams:true,candidateExamTargets:{where:{active:true,exam:{active:true}},select:{exam:{select:{code:true}}}}}}}});
  for(const {userId,examGoalCodes,user} of learners) {
    const active=new Set(user.candidateExamTargets.map(t=>canonicalExamCode(t.exam.code)));
    for(const code of new Set([...examGoalCodes,...user.dreams.map(d=>d.code)])) {
      if(active.has(canonicalExamCode(code))) continue;
      await prisma.$transaction(async tx=>{
        await lockAccount(tx,userId);
        const dream=await tx.studyDream.findUnique({where:{userId_code:{userId,code}}});
        const profile=await tx.studentProfile.findUnique({where:{userId},select:{examGoalCodes:true}});
        if(dream?.archived || (!dream && !profile?.examGoalCodes.includes(code))) return;
        const plan=(dream?.plan ?? {}) as Record<string,number>;
        await activateDirectoryDream(tx,userId,code,{level:dream?.level ?? "BEGINNER",date:dream?.targetDate ?? null,count:plan.preferredPapers ?? 1,start:plan.preferredStartMinutes ?? 480,gap:plan.paperGapMinutes ?? 45,minutes:plan.minutes ?? 45});
      });
    }
  }
}
