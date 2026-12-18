import { prisma } from "@/server/db";
import { calendarDay } from "@/shared/study-calendar";
import { hasBrainPro } from "./pro";
import { apexReview,dueRecallTopics } from "./apex";

export async function recentExamReview(userId:string, examId:string) {
  const [papers,pro]=await Promise.all([prisma.examAttempt.findMany({
    where:{userId,examId,status:"SUBMITTED",submittedAt:{not:null}},
    orderBy:[{submittedAt:"desc"},{id:"desc"}],take:6,
    select:{topicBreakdown:true,correctCount:true,incorrectCount:true,unansweredCount:true,timeTakenSeconds:true}
  }),hasBrainPro(userId)]);
  const review=apexReview(papers);
  const topics=review.priorities.map(t=>t.title);
  if(!pro)return {...review,recallDue:[],trainingTopics:topics};
  const [user,schedule,records]=await Promise.all([
    prisma.user.findUniqueOrThrow({where:{id:userId},select:{timezone:true}}),
    prisma.coachingPreference.findUnique({where:{userId_examId:{userId,examId}},select:{resumeDay:true}}),
    prisma.coachingDrill.findMany({where:{userId,examId,submittedAt:{not:null}},orderBy:{submittedAt:"desc"},
      distinct:["concept"],select:{concept:true,questionId:true,dueDay:true}})
  ]);
  const day=calendarDay(new Date(),user.timezone||"Asia/Kolkata");
  const due=schedule?.resumeDay&&schedule.resumeDay>day?[]:records.filter(r=>r.dueDay&&r.dueDay<=day);
  const questions=due.length?await prisma.question.findMany({where:{id:{in:due.map(r=>r.questionId)},active:true,status:"PUBLISHED"},
    select:{id:true,topic:{select:{title:true}},syllabusRef:true}}):[];
  const labels=new Map(questions.map(q=>[q.id,q.topic?.title||q.syllabusRef||""]));
  const recallDue=dueRecallTopics(due.map(r=>({...r,title:labels.get(r.questionId)??""})),day);
  return {...review,recallDue,trainingTopics:[...new Set([...recallDue,...topics])]};
}
