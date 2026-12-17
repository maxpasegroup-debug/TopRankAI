"use server";

import sharp from "sharp";
import { requireAuth } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { activeBlock } from "@/server/platform/paper-clock";

export async function uploadExamDrawing(attemptId:string,questionId:string,photo:File) {
  const user=await requireAuth();
  if (!(photo instanceof File) || !photo.size || photo.size>850000 || photo.type!=="image/jpeg")
    return {ok:false as const,message:"Please choose a smaller photo."};
  const attempt=await prisma.examAttempt.findFirst({
    where:{id:attemptId,userId:user.id,status:"IN_PROGRESS",reviewStartedAt:null,deadline:{gt:new Date()}},
    select:{deadline:true,dailyExam:{select:{questionIds:true,durationMinutes:true,configSnapshot:true}}},
  });
  const block=attempt && activeBlock(attempt.dailyExam,attempt.deadline);
  if (!attempt || !block?.ids.includes(questionId) || !await prisma.question.count({where:{id:questionId,type:"DRAWING"}}))
    return {ok:false as const,message:"This task is no longer open."};
  // Re-encode to strip metadata and bound the dimensions sent for review.
  const png=await sharp(Buffer.from(await photo.arrayBuffer()),{limitInputPixels:1600000})
    .rotate().resize({width:1280,height:1280,fit:"inside",withoutEnlargement:true}).png({palette:true}).toBuffer().catch(()=>null);
  if (!png) return {ok:false as const,message:"The photo could not be read. Try another image."};
  const row=await prisma.$transaction(async tx=>{
    const lock=await tx.examAttempt.updateMany({
      where:{id:attemptId,userId:user.id,deadline:attempt.deadline,status:"IN_PROGRESS",reviewStartedAt:null},
      data:{draftRevision:{increment:0}},
    });
    if (!lock.count || Date.now()>=block.end) return null;
    const image={png:new Uint8Array(png)};
    return tx.examDrawing.upsert({where:{attemptId_questionId:{attemptId,questionId}},
      create:{attemptId,questionId,...image},update:image,select:{id:true}});
  });
  return row ? {ok:true as const,id:row.id} : {ok:false as const,message:"The time for this task has ended."};
}
