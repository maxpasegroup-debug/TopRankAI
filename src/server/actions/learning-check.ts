"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAuth } from "@/server/auth/session";
import { assertStudent } from "@/server/student/service";
import { prisma } from "@/server/db";
import { lockAccount } from "@/server/platform/training-wallet";
import { localDateKey } from "@/server/platform/utils";
import { requireStudyUser } from "@/server/platform/study-access";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { GENERAL, checkHref, circumstances, studyPreferences, examCheckItems, generalItems, itemsOf, nextCheckDate, remainingTopic, resultOf, scoreCheck } from "@/server/platform/learning-check";

export async function startCheck(form:FormData) {
  const user = await requireAuth();
  assertStudent(user);
  const scope = String(form.get("scope"));
  const book = await getDreamBook(user.id);
  const dream = book.dreams.find(d => d.code === scope);
  if (scope !== GENERAL && !dream) redirect("/app/dream-book");
  const message = await prisma.$transaction(async tx => {
    await lockAccount(tx,user.id);
    const history = await tx.learningCheck.findMany({where:{userId:user.id,scope},orderBy:{startedAt:"desc"}});
    const last = history[0];
    if (last && (!last.submittedAt || scope === GENERAL)) return "";
    if (last && dream?.date && localDateKey(new Date(),book.timezone) > dream.date) return "";
    if (last) {
      const due = nextCheckDate(last);
      if (!due || +due > Date.now()) return "";
    }
    const lastResult = resultOf(last);
    const focus = lastResult?.focus || lastResult?.nextTopic || "";
    const items = scope === GENERAL ? generalItems : await examCheckItems(tx,user.id,dream!.exam.id,history.flatMap(itemsOf),focus,dream!.level,resultOf(last)?.focusField);
    if (items.length < (focus ? 1 : 3)) return "bank";
    await tx.learningCheck.create({data:{userId:user.id,scope,items,kind:scope===GENERAL ? "GENERAL" : last ? "REASSESSMENT" : "BASELINE"}});
    return "";
  });
  revalidatePath("/app","layout");
  redirect(checkHref(scope) + (message ? "&notice="+message : ""));
}

export async function submitCheck(form: FormData) {
  const user = await requireAuth();
  assertStudent(user);
  const id = String(form.get("id"));
  const row = await prisma.learningCheck.findFirst({where:{id,userId:user.id}});
  if (!row) redirect("/app");
  const path = checkHref(row.scope);
  if (row.submittedAt) redirect(path);
  const items = itemsOf(row);
  const answers = items.map((item,i) => {
    const raw = form.get("q"+i);
    return typeof raw === "string" && /^\d+$/.test(raw) && Number(raw)<item.options.length ? Number(raw) : -1;
  });
  if (answers.includes(-1)) redirect(path+"&notice=incomplete");
  const result = scoreCheck(items,answers);
  if (row.kind === "REASSESSMENT") {
    const priorRows=await prisma.learningCheck.findMany({where:{userId:user.id,scope:row.scope,submittedAt:{not:null},startedAt:{lt:row.startedAt}},orderBy:{startedAt:"desc"},select:{result:true}});
    const history=priorRows.map(resultOf).filter(r=>r!==null);
    const earlier=history[0];
    const target=earlier?.focus || earlier?.nextTopic;
    const field = earlier?.focusField === "subject" ? "subjects" : "topics";
    const before=history.flatMap(r=>r[field]).find(t=>t.name===target);
    const after=result[field].find(t=>t.name===target);
    const remaining = !result.focus && remainingTopic([result,...history]);
    if (remaining) result.nextTopic=remaining.name;
    if (before && after) result.comparison={name:before.name,previousCorrect:before.correct,previousTotal:before.total,correct:after.correct,total:after.total};
  }
  const selected = String(form.get("circumstances") ?? "");
  if (row.scope === GENERAL && circumstances.includes(selected)) result.circumstances = selected;
  await prisma.learningCheck.updateMany({where:{id,userId:user.id,submittedAt:null},data:{answers,result,submittedAt:new Date()}});
  revalidatePath("/app","layout");
  redirect(path);
}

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

export async function saveStudyPreferences(form:FormData) {
  const user=await requireAuth();
  assertStudent(user);
  const row=await prisma.learningCheck.findFirst({where:{userId:user.id,scope:GENERAL,kind:"GENERAL",submittedAt:{not:null}}});
  const result=resultOf(row);
  if(!row || !result) redirect(checkHref(GENERAL));
  for(const [field,options] of Object.entries(studyPreferences)) {
    const key=field as keyof typeof studyPreferences;
    const value=String(form.get(key) ?? "");
    if(value && !options.includes(value)) redirect(checkHref(GENERAL));
    if(value) result[key]=value; else delete result[key];
  }
  await prisma.learningCheck.update({where:{id:row.id},data:{result}});
  revalidatePath("/app","layout");
  redirect(checkHref(GENERAL)+"&notice=saved");
}
