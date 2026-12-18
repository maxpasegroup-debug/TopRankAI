import { prisma } from "@/server/db";
import type { Prisma, PreparationLevel } from "@/generated/prisma/client";
import { directoryRecords } from "@/data/exam-directory";
import { canonicalExamCode } from "@/shared/exam-directory";
import { requiresSelection, validPaperCodes } from "@/shared/paper-choices";
import { directoryDefaultParts, readExamPattern } from "./patterns";
import { lockAccount } from "./training-wallet";

type Routine = { partCodes?:string[]; level:PreparationLevel; date:Date; count:number; start:number; gap:number; minutes:number };
export async function activateDirectoryDream(tx:Prisma.TransactionClient,userId:string,code:string,routine:Routine) {
  const entry=directoryRecords.find(record=>record.code===canonicalExamCode(code));
  if(!entry) return;
  const parts = directoryDefaultParts(entry.code);
  const codes=validPaperCodes(entry.code,parts,{partCodes:routine.partCodes});
  if (!codes) throw new Error("Choose valid papers for this exam.");
  const exam=await tx.exam.upsert({where:{code:entry.code},update:{},create:{code:entry.code,name:entry.name,officialUrl:entry.officialUrl,category:entry.category}});
  // Earlier directory imports archived their catalogue rows. A saved dream can
  // use that same identity for private training without publishing a listing.
  if (!exam.active) await tx.exam.update({where:{id:exam.id},data:{active:true,status:"DRAFT"}});
  const subjectCode="PRACTICE_"+entry.code;
  const subject=await tx.subject.upsert({where:{code:subjectCode},update:{},create:{code:subjectCode,slug:"practice-"+entry.code.toLowerCase(),name:entry.name,status:"PUBLISHED"}});
  await tx.examSubject.upsert({where:{examId_subjectId:{examId:exam.id,subjectId:subject.id}},update:{},create:{examId:exam.id,subjectId:subject.id}});
  const configuration=await tx.examConfiguration.findUnique({where:{examId:exam.id},select:{sections:true}});
  if (parts.length && !readExamPattern(configuration?.sections)) {
    const part = parts[0];
    const data = {totalQuestions:part.totalQuestions, durationMinutes:part.durationMinutes, dailyTestQuestions:part.totalQuestions, dailyTestMinutes:part.durationMinutes, sections:{parts}};
    await tx.examConfiguration.upsert({where:{examId:exam.id}, update:data, create:{examId:exam.id,...data}});
  }
  const selection=codes?.length ? {examParts:codes,examPart:codes[0]} : {};
  const targetYear=routine.date.getUTCFullYear();
  await tx.candidateExamTarget.updateMany({where:{userId,examId:exam.id,active:true,targetYear:{not:targetYear}},data:{active:false}});
  const key={userId,examId:exam.id,targetYear};
  await tx.candidateExamTarget.upsert({where:{userId_examId_targetYear:key},update:{...selection,active:true,preparationLevel:routine.level,targetExamDate:routine.date,dailyPaperCount:routine.count,dailyStartMinutes:routine.start,paperGapMinutes:routine.gap,dailyMinutes:routine.minutes},create:{...key,...selection,preparationLevel:routine.level,targetExamDate:routine.date,dailyPaperCount:routine.count,dailyStartMinutes:routine.start,paperGapMinutes:routine.gap,dailyMinutes:routine.minutes}});
}

export async function restoreDirectoryTargets() {
  const learners=await prisma.studentProfile.findMany({where:{user:{status:"ACTIVE"}},select:{userId:true,examGoalCodes:true,user:{select:{dreams:true,candidateExamTargets:{where:{active:true,exam:{active:true}},select:{exam:{select:{code:true}}}}}}}});
  for(const {userId,examGoalCodes,user} of learners) {
    const active=new Set(user.candidateExamTargets.map(t=>canonicalExamCode(t.exam.code)));
    for(const code of new Set([...examGoalCodes,...user.dreams.map(d=>d.code)])) {
      if(active.has(canonicalExamCode(code))) continue;
      // Never invent a selection when restoring a goal saved before choices were required.
      if(requiresSelection(code,directoryDefaultParts(code))) continue;
      await prisma.$transaction(async tx=>{
        await lockAccount(tx,userId);
        const dream=await tx.studyDream.findUnique({where:{userId_code:{userId,code}}});
        if(!dream?.targetDate || dream.archived || dream.waitingForResult) return;
        const plan=(dream?.plan ?? {}) as Record<string,number>;
        await activateDirectoryDream(tx,userId,code,{level:dream?.level ?? "BEGINNER",date:dream.targetDate,count:plan.preferredPapers ?? 1,start:plan.preferredStartMinutes ?? 480,gap:plan.paperGapMinutes ?? 45,minutes:plan.minutes ?? 45});
      });
    }
  }
}
