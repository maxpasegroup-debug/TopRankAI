import { prisma } from "@/server/db";
import { countLearner, type reviewWindow, type Summary } from "./eva-review";

// Bounded student batches. No free text, demographic fields or individual results
// are retained after reducing a batch into counts of distinct learners.
export async function collectPatterns(window:ReturnType<typeof reviewWindow>) {
  const {from,end,previous,firstDate,date,horizon,yesterday}=window;
  const week={gte:from,lt:end}, prior={gte:previous,lt:from};
  const dates={gte:firstDate,lt:date};
  const summary:Summary={students:0,active:0,patterns:[]};
  let lastId="";
  const take=100;
  for (;;) {
    const students=await prisma.user.findMany({
      where:{id:{gt:lastId},role:{in:["STUDENT","CANDIDATE"]},status:"ACTIVE",createdAt:{lt:end}},
      orderBy:{id:"asc"},take,
      select:{
        id:true,
        examAttempts:{where:{submittedAt:week,status:"SUBMITTED"},
          select:{examId:true,correctCount:true,incorrectCount:true,unansweredCount:true}},
        candidateExamTargets:{where:{active:true,targetExamDate:{gte:date,lte:horizon},exam:{active:true}},select:{examId:true}},
        practiceAttempts:{where:{submittedAt:week},select:{correct:true}},
        dailyGoals:{where:{goalDate:dates},select:{completedAt:true}},
        learningChecks:{where:{kind:{not:"PAPER_REVIEW"},OR:[{startedAt:week},{submittedAt:week},{reviewedAt:week}]},
          select:{startedAt:true,submittedAt:true,reviewedAt:true}},
        _count:{select:{
          practiceAttempts:{where:{submittedAt:prior}},
          examAttempts:{where:{submittedAt:prior,status:"SUBMITTED"}},
          dailyExams:{where:{scheduledDate:dates,status:{in:["MISSED","EXPIRED"]}}},
          revisionQueue:{where:{status:"PENDING",dueDate:{lt:date}}},
          studySessions:{where:{startedAt:week}},
          lessonProgress:{where:{completedAt:week}},
          topicProgress:{where:{lastStudiedAt:week}},
          brainSessions:{where:{startedAt:week}},
          brainGames:{where:{solvedAt:week}},
          brainRetries:{where:{startedAt:week}},
          audioSessions:{where:{lastPlayedAt:week}},
          helpRequests:{where:{createdAt:week}},
          aiUsageLogs:{where:{createdAt:week,success:false}},
        }},
      },
    });
    for(const student of students) {
      const {examAttempts,practiceAttempts,dailyGoals,learningChecks,_count:n}=student;
      countLearner(summary,{
        papers:examAttempts,attempts:practiceAttempts.length,wrong:practiceAttempts.filter(a=>!a.correct).length,
        goals:dailyGoals.length,done:dailyGoals.filter(g=>g.completedAt).length,overdue:n.revisionQueue,
        unreviewed:learningChecks.some(c=>c.submittedAt && !c.reviewedAt),
        unfinished:learningChecks.some(c=>!c.submittedAt && c.startedAt<yesterday),
        nearWithoutPaper:student.candidateExamTargets.some(t=>!examAttempts.some(a=>a.examId===t.examId)),
        retries:n.brainRetries,missed:n.dailyExams,
        help:n.helpRequests,failures:n.aiUsageLogs,
        otherStudy:!!(n.studySessions || n.lessonProgress || n.topicProgress || n.brainSessions ||
          n.brainGames || n.audioSessions || learningChecks.length),
        previousStudy:!!(n.examAttempts || n.practiceAttempts),
      });
    }
    if(students.length<take) break;
    lastId=students[students.length-1].id;
  }
  summary.patterns.sort((a,b)=>b.count-a.count);
  return summary;
}
