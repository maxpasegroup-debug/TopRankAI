import { getProSubscription } from "./pro";
import { recentExamReview } from "./apex-history";
import { cache } from "react";
import { profileOf,runOf } from "@/shared/discovery";
import { teachingPreferences } from "./coaching";
import { resultOf } from "./learning-check";
import { prisma } from "@/server/db";
import { coachingStyles, explanationGuidance, isCheckInDue, type ExamDayPrompt } from "@/shared/exam-day";
import type { getDreamBook } from "./studio-dreams";
import { localDateKey } from "./utils";

export async function examDayPrompt(userId:string, book:Awaited<ReturnType<typeof getDreamBook>>, now=new Date()):Promise<ExamDayPrompt|null> {
  const today = localDateKey(now, book.timezone);
  const eligible = book.dreams.filter(d=>!d.waitingForResult && d.date && d.date<=today);
  if (!eligible.length) return null;
  const [saved,lastFinished] = await Promise.all([
    prisma.examDayCheckIn.findMany({
      where:{userId, OR:eligible.map(d=>({code:d.code,targetDate:new Date(d.date)}))},
      select:{code:true,targetDate:true,completedAt:true,remindOn:true,remindAfter:true},
    }),
    prisma.examDayCheckIn.findFirst({where:{userId,completedAt:{not:null}},orderBy:{completedAt:"desc"},select:{completedAt:true}}),
  ]);
  const finishedAtToday=lastFinished?.completedAt && localDateKey(lastFinished.completedAt,book.timezone)===today
    ? lastFinished.completedAt : undefined;
  const due = eligible.filter(d=>isCheckInDue(d.date,today,now,saved.find(r=>
    r.code===d.code && r.targetDate.toISOString().slice(0,10)===d.date),finishedAtToday));
  due.sort((a,b)=>Number(b.date===today)-Number(a.date===today) ||
    Number(b.code===book.active?.code)-Number(a.code===book.active?.code) || b.date.localeCompare(a.date));
  const dream = due[0];
  if (!dream) return null;
  return {code:dream.code,date:dream.date,today,name:dream.exam.shortName || dream.exam.name,
    alternatives:book.dreams.filter(d=>d.code!==dream.code && !d.waitingForResult)
      .map(d=>({code:d.code,name:d.exam.shortName || d.exam.name}))};
}

export const examDayStyle = cache(async (userId:string) => {
  const preference = await prisma.examDayCheckIn.findFirst({where:{userId,completedAt:{not:null},coachingStyle:{not:null}},
    orderBy:{completedAt:"desc"}, select:{coachingStyle:true}});
  return coachingStyles.find(style=>style===preference?.coachingStyle) ?? null;
});

export async function examDayMemory(userId:string, scope?:string) {
  const select = {code:true,experience:true,helpfulness:true,feedback:true,decision:true,targetDate:true} as const;
  const [style,latest,forThisExam,dream] = await Promise.all([
    examDayStyle(userId),
    prisma.examDayCheckIn.findFirst({where:{userId,completedAt:{not:null}},orderBy:{completedAt:"desc"},select}),
    scope ? prisma.examDayCheckIn.findFirst({where:{userId,code:scope,completedAt:{not:null}},orderBy:{completedAt:"desc"},select}) : null,
    scope ? prisma.studyDream.findUnique({where:{userId_code:{userId,code:scope}},select:{priorAttempt:true}}) : null,
  ]);
  return {preferredStyle:style,lastReflection:latest,thisExam:forThisExam,priorExamAttempt:dream?.priorAttempt ?? null};
}

export async function examGuidance(userId:string, code:string, examId?:string) {
  const [profile,latest,style,dream,reflection,apex]=await Promise.all([
    prisma.studentProfile.findUnique({where:{userId},select:{assessmentProfile:true}}),
    prisma.learningCheck.findFirst({where:{userId,scope:code,submittedAt:{not:null}},orderBy:{submittedAt:"desc"},select:{result:true,discovery:true}}),
    examDayStyle(userId),
    prisma.studyDream.findUnique({where:{userId_code:{userId,code}},select:{priorAttempt:true}}),
    prisma.examDayCheckIn.findFirst({where:{userId,code,completedAt:{not:null}},orderBy:{completedAt:"desc"},select:{experience:true,helpfulness:true}}),
    examId ? getProSubscription(userId).then(sub=>sub?.plan==="PRO_MONTHLY" ? recentExamReview(userId,examId) : undefined) : undefined,
  ]);
  const preferences=teachingPreferences(profileOf(profile?.assessmentProfile),code,dream?.priorAttempt);
  const result=resultOf(latest);
  const run=runOf(latest);
  const attention=run?.reason==="Calculation error" ? "Show a sign and unit check." :
    run?.reason==="I missed a detail" ? "Point out the key condition in the question." : "";
  const teaching=[explanationGuidance(style,null,reflection?.experience,reflection?.helpfulness),preferences.coaching,attention,
    apex && "In the solution, point out one tempting error and show a short independent check. Do not reveal any personal results."]
    .filter(Boolean).join(" ") || undefined;
  return {teaching,preferences,apex,focus:result?.focus||result?.nextTopic,
    priorCheck:result && {correct:result.correct,total:result.total,comparison:result.comparison},
    completedTasks:run?.plan?.done.length};
}

export async function paperExplanationGuidance(userId:string, code:string) {
  return (await examGuidance(userId,code)).teaching;
}
