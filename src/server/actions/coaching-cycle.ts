"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {prisma} from "@/server/db";
import {requireStudyUser} from "@/server/platform/study-access";
import {getDreamBook} from "@/server/platform/studio-dreams";
import {lockAccount} from "@/server/platform/training-wallet";
import {getPlan,freshItem,itemHash} from "@/server/platform/coaching-programme";
import {reflections,nextRecall} from "@/shared/coaching-cycle";
import {shiftDay} from "@/shared/study-calendar";

export async function coachAction(form:FormData){
  const {id:userId}=await requireStudyUser();
  const book=await getDreamBook(userId);
  const examId=String(form.get("exam"));
  const op=form.get("action");
  const outcome=await prisma.$transaction(async db=>{
    await lockAccount(db,userId);
    const state=await getPlan(db,userId,book);
    if(!state||state.dream.exam.id!==examId||state.dream.waitingForResult||state.dream.target?.needsPaperChoice)return "changed";
    const target=await db.candidateExamTarget.findFirst({where:{userId,examId,active:true,id:state.dream.target?.targetId}});
    if(!target)return "changed";
    const {day,profile,rules,plan}=state;
    if(op==="schedule"){
      const minutes=Number(form.get("minutes"));
      const goal=String(form.get("goal")??"").trim();
      const pause=Number(form.get("pause"));
      if(!Number.isInteger(minutes)||minutes<1||minutes>state.remaining||goal.length>100||![0,1,3,7].includes(pause))return "invalid";
      const values={minutes,goal,resumeDay:pause?shiftDay(day,pause):null};
      await db.coachingPreference.upsert({where:{userId_examId:{userId,examId}},create:{userId,examId,...values},update:values});
      return "saved";
    }
    if(plan.paused||!plan.blocks.length)return "changed";
    const targetTopic=profile.topics.find(t=>t.sourceId===form.get("source") && t.ready);
    if(!targetTopic)return "changed";
    const pending=profile.history.find(r=>r.concept===targetTopic.key && !r.submittedAt);
    if(op==="begin"){
      const reason=reflections.find(r=>r===form.get("reflection"));
      if(!reason)return "reason";
      if(pending)return "started";
      const q=await freshItem(db,userId,state,targetTopic);
      if(!q)return "unavailable";
      await db.coachingDrill.create({data:{userId,examId,concept:targetTopic.key,sourceId:targetTopic.sourceId,
        questionId:q.id,version:itemHash(q),reflection:reason,stage:targetTopic.stage}});
      return "started";
    }
    if(op!=="answer"||!pending||form.get("drill")!==pending.id)return "changed";
    const q=await freshItem(db,userId,state,targetTopic,pending.questionId);
    if(!q||itemHash(q)!==pending.version){
      // A withdrawn, edited or subsequently seen item cannot count as a valid retest.
      await db.coachingDrill.deleteMany({where:{userId,examId,id:pending.id,submittedAt:null}});
      return "changed";
    }
    const raw=form.get("choice");
    if(typeof raw!=="string" || !/^(0|[1-9]\d*)$/.test(raw)||Number(raw)>=q.options.length)return "answer";
    const correct=Number(raw)===q.key;
    const dueDay=nextRecall(day,pending.stage,correct,rules.intervals);
    await db.coachingDrill.update({where:{id:pending.id,userId,examId,submittedAt:null},
      data:{correct,selection:Number(raw),submittedAt:new Date(),dueDay}});
    return "result";
  },{timeout:30000});
  revalidatePath("/app/coach");
  revalidatePath("/app");
  redirect("/app/coach?notice="+outcome+(["result","started","changed","unavailable"].includes(outcome)?"#correction":""));
}
