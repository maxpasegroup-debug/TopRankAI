import { examDayMemory } from "./exam-day";
import { balance } from "./training-wallet";
import { rewardsWallet } from "./studio-rewards";
import { localDateKey } from "./utils";
import { cache } from "react";
import { prisma } from "@/server/db";
import { getDreamBook } from "./studio-dreams";
import { getTrainingSessions } from "./studio-training";
import { GENERAL, checkHref, examCheckItems, itemsOf, latestCheck, nextCheckDate, resultOf } from "./learning-check";

export const coachStep = cache(async (userId:string, examId:string, reservedCredits=0) => {
  const book = await getDreamBook(userId);
  const dream = book.dreams.find(d=>d.exam.id===examId);
  const [general,check,sessions,reflection] = await Promise.all([
    latestCheck(userId,GENERAL),
    dream ? latestCheck(userId,dream.code) : null,
    dream?.target ? getTrainingSessions(userId,dream.target) : [],
    examDayMemory(userId,dream?.code),
  ]);
  const context = {examDay:reflection, startingPoint:book.startingPoint, plannedReview:dream?.plan?.intensity, waitingForResult:dream?.waitingForResult ?? false, level:dream?.level, minutes:dream?.plan?.minutes, target:dream?.date,
    generalSkills:resultOf(general)?.topics, generalFocus:resultOf(general)?.focus,
    circumstances:resultOf(general)?.circumstances, studyChallenge:resultOf(general)?.challenge, preferredFormat:resultOf(general)?.format, diagnostic:resultOf(check),
    correctionReviewed:!!check?.reviewedAt, reassessmentDue:check ? nextCheckDate(check) : null,
    sessions:sessions.map(s=>({kind:s.kind,status:s.status,cost:s.purchase?.cost}))};
  const action=(label:string,href:string,reason:string)=>({label,href,reason,context});
  const ongoing=sessions.find(s=>s.status==="In progress" && s.href);
  if (ongoing?.href) return action("Resume paper",ongoing.href,"Your timed paper is still open.");
  if (dream?.waitingForResult) return action("Open Dream Book","/app/dream-book","Your daily practice is paused while you wait for the result. Resume when you feel ready.");
  if (!general?.submittedAt) return action("Open general assessment",checkHref(GENERAL),"Start with a short check of reasoning, reading and attention.");
  if (!dream) return action("Open Dream Book","/app/dream-book","Choose an active exam to see a training plan.");
  const diagnostic=resultOf(check);
  const focus=diagnostic?.focus || diagnostic?.nextTopic || "";
  if (check && (!check.submittedAt || diagnostic?.focus && !check.reviewedAt))
    return action("Continue my assessment",checkHref(dream.code),focus ? "Review your missed step in "+focus+"." : "Finish your current diagnostic.");
  if (!check || (context.reassessmentDue && +context.reassessmentDue<=Date.now() && (!dream.date || localDateKey(new Date(),book.timezone)<=dream.date))) {
    const history=await prisma.learningCheck.findMany({where:{userId,scope:dream.code},select:{items:true}});
    const pool=await examCheckItems(prisma,userId,dream.exam.id,history.flatMap(itemsOf),focus,dream.level,resultOf(check)?.focusField);
    if (pool.length >= (focus ? 1 : 3)) return action("Open dream assessment",checkHref(dream.code),focus ? "Check "+focus+" with a fresh question." : "Measure your starting point on reviewed exam questions.");
  }
  const [subscription, rewards] = await Promise.all([prisma.subscription.findUnique({where:{userId}}), rewardsWallet(userId)]);
  const wallet = balance(subscription);
  const available = wallet.monthly + wallet.extra + rewards.available - reservedCredits;
  const accessible = sessions.filter(s => (s.href || dream.code === book.active?.code) && (!s.purchase || s.purchase.cost <= available));
  const ready=accessible.find(s=>s.kind==="weakness" && s.status==="Ready") ?? accessible.find(s=>s.status==="Ready" || s.purchase);
  if (ready) return action(ready.purchase ? "Review paper preparation" : ready.title,ready.href ?? "/app/training",ready.purchase ? "Your paper can be prepared for up to "+ready.purchase.cost+" credits." : ready.detail);
  const day = localDateKey(new Date(),book.timezone);
  const daily = await prisma.brainSession.findUnique({where:{userId_day:{userId,day}},select:{startedAt:true,finishedAt:true}});
  if (daily?.startedAt && !daily.finishedAt) return action("Resume brain challenge","/app/brain?view=challenge","Continue the challenge you started today.");
  if (available < 1) return action("Review my assessment",checkHref(GENERAL),"Revisit your saved answers and explanations for free.");
  if(context.studyChallenge==="Remembering topics later" && !await prisma.brainGameResult.findFirst({where:{userId,day,game:"memory"},select:{game:true}})) return action("Open recall exercises","/app/brain/games/memory","Try the memory exercises in Brain Studio and review one missed concept tomorrow. Check the cost shown before starting a game.");
  const prior = reflection.priorExamAttempt;
  if (prior && typeof prior === "object" && !Array.isArray(prior)) {
    const game = prior.confidence === "Very confident" ? {id:"sprint",label:"Try the arithmetic sprint",why:"You feel confident in this exam. Try applying that reasoning under time pressure."}
      : prior.confidence === "Finding my feet" ? {id:"sequence",label:"Try Number Rhythm",why:"Build confidence by spotting patterns at your own pace."} : null;
    if (game && !await prisma.brainGameResult.findFirst({where:{userId,day,game:game.id},select:{game:true}}))
      return action(game.label,"/app/brain?play="+game.id,game.why+" The game costs 1 credit.");
  }
  if (daily?.finishedAt) return action("Review today’s challenge","/app/brain?view=challenge","Your challenge is complete. Revisit your answers and explanations.");
  return action("Open daily brain challenge","/app/brain?play=challenge","Use 1 credit for today’s attention or reasoning challenge while you wait for your next paper.");
});
