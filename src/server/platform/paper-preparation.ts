import { apexTopic } from "./apex";
import { PREPARATION_MS } from "@/shared/daily-workload";
import { canonicalExamCode } from "@/shared/exam-directory";
import { examGuidance } from "./exam-day";
import { focusFirst } from "./coaching";
import { StudyMessage } from "./public-message";
import { createHash, randomUUID } from "node:crypto";
import { writeOpenPrompt } from "@/server/ai/open-response";
import { prisma } from "@/server/db";
import { logger } from "@/server/logger";
import type { PaperPreparation, Prisma } from "@/generated/prisma/client";
import { refreshExamSources } from "./official-monitor";
import { reviewQuestions } from "@/server/ai/question-review";
import { checkQuestionNovelty } from "@/server/ai/question-novelty";
import { eligibleRepeat, exposureHistory, pruneExposureReferences } from "./question-history";
import { examLevels } from "./scheduled-sitting";
import { writeDailyBatch } from "@/server/ai/daily-questions";
import { getCandidateExams, partForSlot, type CandidateExam } from "./candidate";
import { scheduledInventory, regionalLanguage } from "./eva-inventory";
import { withPreparation } from "@/server/ai/job-spend";
import { BudgetError } from "@/server/ai/eva-spend";
import { economy } from "@/server/ai/eva-policy";
import { bankFields, bankFingerprint } from "@/server/question/bank-check";
import { recentExamReview } from "./apex-history";
import { evaRevision, inventoryOnly, verifiedRollout } from "@/server/ai/eva-policy";
import { chargeActivity, checkActivityBalance, featureObject, lockAccount, settlePreparation } from "./training-wallet";
import { restoreDirectoryTargets } from "./directory-training";
import { getPaperSchedule } from "./paper-schedule";
import { sittingKey, preparationWindow } from "./scheduled-sitting";
import { getSyllabusDocuments, getOfficialSyllabusExcerpt } from "./syllabus-sources";
import { localDateKey, todayDate, addDays } from "./utils";
import { findExamPart, examPattern, questionQuotas, supportsFullPaper } from "./patterns";
import { publishRanking } from "./weekly-exam";
import { RANKING_SIZE, rankingStart, sundayWindow } from "@/shared/sunday-exam";
import type { MarkedWeeklyQuestion } from "@/shared/sunday-exam";

const batchSize = 6;
const minutes = (n:number) => new Date(Date.now()+n*60000);
const digest = (value:string) => createHash("sha256").update(value).digest("hex");
type Job = Prisma.PaperPreparationCreateManyInput;

export async function schedulePapers() {
  const now = new Date(), today = todayDate();
  if (Date.now() >= nextCatalogueCheck) {
    await restoreDirectoryTargets();
    nextCatalogueCheck=Date.now()+60000;
  }
  const users = await prisma.candidateExamTarget.findMany({distinct:["userId"],where:{active:true,user:{status:"ACTIVE"},exam:{active:true}},select:{userId:true}});
  const adminJobs:Job[]=[];
  for (const {userId} of users) {
    for (const exam of await getCandidateExams(userId)) {
      if (exam.waitingForResult) continue;
      const todayKey=localDateKey(now);
      adminJobs.push({id:[todayKey,exam.examId,"official",0,0,"SOURCES",0].join("/"),day:todayKey,examId:exam.examId,part:"official",section:0,slot:0,kind:"SOURCES",batch:0,quantity:1});
      const dates=localDateKey(new Date(+now+PREPARATION_MS))!==todayKey ? [today,addDays(today,1)] : [today];
      for(const date of dates) {
        const day=date.toISOString().slice(0,10);
        const schedule=await getPaperSchedule(userId,exam,date);
        for(const sitting of schedule) {
          if(sitting.hasPaper || sitting.status!=="SCHEDULED" || !preparationWindow(sitting.startsAt,now) || (sitting.slot>0 && schedule[sitting.slot-1].status!=="SUBMITTED")) continue;
          const part=partForSlot(exam,date,sitting.slot);
          if(!supportsFullPaper(part, exam.code)) continue;
          const key=sittingKey(exam.targetId,day,sitting.slot,sitting.startsAt,exam.level,part);
          const remaining=Math.max(1,Math.ceil((+sitting.startsAt-+now)/60000));
          await prisma.notification.createMany({skipDuplicates:true,data:[{id:"paper-reminder-"+key,userId,type:"DAILY_EXAM",
            title:"Prepare your paper · "+remaining+" min until your exam",body:(exam.shortName || exam.name)+" starts at "+sitting.startsAt.toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit",timeZone:"Asia/Kolkata"})+" IST. Open Training Arena to review the credit quote and prepare your paper.",
            href:"/app/training/open?exam="+encodeURIComponent(exam.code)}]});
        }
      }
    }
  }
  if(!inventoryOnly() && adminJobs.length) await prisma.paperPreparation.createMany({data:adminJobs,skipDuplicates:true});
}
let nextCatalogueCheck=0;

export async function scheduleRanking(now = new Date()) {
  const { latest: day, open } = sundayWindow(now);
  if (await prisma.weeklyRankPaper.count({where:{day}})) return;
  // A restart after midnight can still finish work already scheduled on Sunday.
  if (!open) {
    if (await prisma.paperPreparation.count({where:{day,kind:"RANKING"}})) await publishRanking(day);
    return;
  }
  const jobs:Job[] = [];
  for (let offset=0; offset<RANKING_SIZE; offset+=batchSize) {
    jobs.push({
      id:[day,"ranking","general",0,0,"RANKING",offset].join("/"), day,
      examId:"ranking", part:"general", section:0, slot:0, kind:"RANKING",
      batch:offset/batchSize, quantity:Math.min(batchSize,RANKING_SIZE-offset), opensAt:rankingStart(day),
    });
  }
  await prisma.paperPreparation.createMany({data:jobs,skipDuplicates:true});
  await publishRanking(day);
}

export async function purchasePaper(userId:string, exam:CandidateExam, slot:number, day:string, expectedKey:string, quote:number, expectedReviewed=false) {
  const now=new Date(), date=new Date(day+"T00:00:00Z");
  if(day!==localDateKey(now) && day!==localDateKey(new Date(+now+PREPARATION_MS))) throw new StudyMessage("Refresh Training Arena for today's schedule.");
  const schedule=await getPaperSchedule(userId,exam,date), sitting=schedule[slot], part=partForSlot(exam,date,slot);
  if(!sitting || !supportsFullPaper(part,exam.code) || sitting.status!=="SCHEDULED" || sitting.hasPaper ||
     +sitting.startsAt>+now+PREPARATION_MS || (slot>0 && schedule[slot-1]?.status!=="SUBMITTED")) throw new StudyMessage("This sitting is unavailable. Refresh your schedule.");
  const key=sittingKey(exam.targetId,day,slot,sitting.startsAt,exam.level,part);
  if(key!==expectedKey || !Number.isSafeInteger(quote)) throw new StudyMessage("Your schedule or credit quote changed. Refresh Training Arena.");
  const priorities=evaRevision()?(await recentExamReview(userId,exam.examId)).trainingTopics:[];
  const jobs:Job[]=[];
  part.sections.forEach((section,index)=>{
    for(const [kind,count] of questionQuotas(section)) {
      for(let offset=0;offset<count;offset+=batchSize) jobs.push({id:[key,index,kind,offset].join("/"),sittingKey:key,targetId:exam.targetId,level:exam.level,opensAt:sitting.startsAt,day,examId:exam.examId,part:part.code,section:index,slot:sitting.slot,kind,batch:offset/batchSize,quantity:Math.min(batchSize,count-offset)});
    }
  });

  if(!jobs.length) throw new Error("This paper has no supported sections.");
  await prisma.$transaction(async tx=>{
    await lockAccount(tx,userId);
    const operation="prepare/"+key, where={userId_operation:{userId,operation}};
    const existing=await tx.activityCharge.findUnique({where});
    if(existing?.paperState==="refunded") throw new StudyMessage("This sitting was refunded. Choose a new schedule to prepare it again.");
    if(existing) return;
    const dream=await tx.studyDream.findUnique({where:{userId_code:{userId,code:canonicalExamCode(exam.code)}},select:{waitingForResult:true}});
    if(dream?.waitingForResult) throw new StudyMessage("Resume this dream in Dream Book before preparing a paper.");
    if(await tx.paperPreparation.count({where:{sittingKey:key}})) throw new StudyMessage("This paper already has a preparation request.");
    const {ids,counts,cost,reviewed}=await scheduledInventory(tx,userId,exam,part,date,priorities);
    if(cost!==quote || reviewed!==expectedReviewed) throw new StudyMessage("Your credit quote changed. Refresh Training Arena to confirm the new price.");
    if(ids.length){
      await tx.question.updateMany({where:{id:{in:ids}},data:{tags:{push:"scheduled:"+key}}});
      // Pre-fill each exact section and type, leaving the worker only the shortfall.
      for(const job of jobs){
        const group=job.section+"/"+job.kind, available=counts.get(group)??0;
        job.written=Math.min(job.quantity,available);
        counts.set(group,available-job.written);
        if(job.written===job.quantity) job.state="ready";
      }
    }
    if(reviewed){
      await checkActivityBalance(tx,userId,cost);
      await tx.activityCharge.create({data:{userId,operation,cost:0,examId:exam.examId,paperState:"pending",
        paperDebit:{day,slot,targetId:exam.targetId,confirmedCost:cost,bankIds:ids}}});
      await tx.paperPreparation.createMany({data:jobs});
      return;
    }
    const debit=await chargeActivity(tx,userId,operation,cost);
    if(!debit) throw new StudyMessage("The wallet could not reserve credits.");
    // Create only the selected discipline, atomically with the order.
    if (exam.code === "UGC_NET" || exam.code === "CUET") {
      const code = part.sections[exam.code === "UGC_NET" ? 1 : 0].subjectCode!;
      const subject = await tx.subject.upsert({
        where: { code }, update: {},
        create: { code, name: part.name, slug: code.toLowerCase().replace(/_/g, "-"), status: "PUBLISHED" },
      });
      const key = { examId: exam.examId, subjectId: subject.id };
      await tx.examSubject.upsert({ where: { examId_subjectId: key }, update: {}, create: key });
    }
    await tx.activityCharge.update({where,data:{examId:exam.examId,paperState:"pending",paperDebit:{...debit,day,slot,targetId:exam.targetId,cycle:debit.cycle ?? null,bankIds:ids}}});
    await tx.paperPreparation.createMany({data:jobs});
  },{timeout:20000});
}

async function refundUnavailablePapers() {
  const orders = await prisma.activityCharge.findMany({ where: { paperState: "pending" } });
  for (const order of orders) {
    const key = order.operation.slice("prepare/".length);
    const debit = featureObject(order.paperDebit);
    const jobs = await prisma.paperPreparation.findMany({ where: { sittingKey: key }, select: { state: true, opensAt: true } });
    const exam = (await getCandidateExams(order.userId)).find(target => target.targetId === debit.targetId);
    const date = new Date(String(debit.day) + "T00:00:00Z");
    const slot = Number(debit.slot);
    const live = !!exam;
    const sitting = live ? (await getPaperSchedule(order.userId, exam!, date))[slot] : undefined;
    const part = live && partForSlot(exam!, date, slot);
    const current = sitting && part && sittingKey(exam!.targetId, String(debit.day), slot, sitting.startsAt, exam!.level, part) === key;
    if (current && String(debit.day) >= localDateKey(new Date()) && jobs.length && jobs.every(job => job.state !== "failed" && job.state !== "superseded") &&
        Date.now() - +order.createdAt < 2 * 3600000) continue;
    await prisma.$transaction(async tx => {
      await lockAccount(tx, order.userId);
      if (!await settlePreparation(tx, order.userId, key, 0, "refunded")) return;
      await tx.paperPreparation.updateMany({ where: { sittingKey: key }, data: { state: "superseded", lease: null } });
      await tx.notification.create({ data: { id: "paper-refunded-" + key, userId: order.userId, type: "DAILY_EXAM",
        title: "Paper preparation closed", body: order.cost ? "Your paper could not be delivered for this sitting. We returned " + order.cost + " credits. Choose another start time to try again." : "This sitting closed before delivery. No credits were spent.", href: "/app/training" } });
    });
  }
}


const rankingTopics = ["logical deduction","quantitative reasoning","English comprehension","data interpretation","number reasoning","verbal reasoning","probability and ratios","logical sequencing","critical reading"];
const questionFocus = ["identify a defining property","apply a rule to an example","distinguish related concepts","interpret an observation","reason from a changed condition","recognise a common misconception"];
async function prepareBatch(job: PaperPreparation, lease: string) {
  if(job.kind==="DIAGNOSTIC") {
    const {prepareDiagnosticBatch}=await import("./assessment-bank");
    await prepareDiagnosticBatch(job,lease);
    return;
  }
  if (job.kind==="SOURCES") {
    await refreshExamSources(job.examId);
    await prisma.paperPreparation.updateMany({where:{id:job.id,lease},data:{state:"ready",lease:null,written:1,detail:null}});
    return;
  }
  let learnerId:string|undefined;
  if(job.targetId) {
    const target=await prisma.candidateExamTarget.findUnique({where:{id:job.targetId},select:{active:true,userId:true}});
    learnerId=target?.userId;
    const exam=target?.active ? (await getCandidateExams(target.userId)).find(e=>e.targetId===job.targetId) : null;
    const day=new Date(job.day+"T00:00:00Z");
    const schedule=exam ? await getPaperSchedule(target!.userId,exam,day) : [];
    const slot=schedule[job.slot],part=exam && partForSlot(exam,day,job.slot);
    if(!exam || !slot || !supportsFullPaper(part, exam.code) || slot.status!=="SCHEDULED" || sittingKey(exam.targetId,job.day,job.slot,slot.startsAt,exam.level,part)!==job.sittingKey) {
      await prisma.paperPreparation.updateMany({where:{id:job.id,lease},data:{state:"superseded",lease:null}});
      return;
    }
  }
  const count = job.quantity-job.written;
  const ranking = job.kind==="RANKING";
  const exam = ranking ? null : await prisma.exam.findUniqueOrThrow({where:{id:job.examId},select:{id:true,code:true,name:true,configuration:{select:{sections:true}}}});
  const guidance=learnerId && exam ? await examGuidance(learnerId,canonicalExamCode(exam.code),exam.id) : undefined;
  const blueprint = exam ? findExamPart(examPattern(exam.code, exam.configuration?.sections),job.part) : null;
  const section = blueprint?.sections[job.section];
  const subject = section?.subjectCode ? await prisma.subject.findUnique({where:{code:section.subjectCode}}) : null;
  let topic = rankingTopics[(job.batch + job.written + job.failures) % rankingTopics.length], topicId:string|null=null;
  let scope = "General reasoning and aptitude. Use timeless, self-contained facts; use only material included in the stem. All numerical data must be supplied.", references:string[]=[],previous:string[]=[];
  if (!ranking) {
    if (!exam || !subject || !section) throw new Error("Exam section has no mapped subject");
    const topics = section.scope ? [] : await prisma.syllabusTopic.findMany({where:{active:true,chapter:{active:true,unit:{active:true,examId:exam.id,subjectId:subject.id}}},select:{id:true,title:true,description:true,chapter:{select:{title:true}}},orderBy:{id:"asc"}});
    let excerpt = null;
    // Spread parallel batches across the section, then advance on a partial or rejected batch.
    const sectionSeed = digest([job.sittingKey, job.section, job.kind].join("/"));
    const start = parseInt(sectionSeed.slice(0,8),16) + job.batch + job.written + job.failures;
    const focus = job.failures || job.written ? undefined : guidance?.apex
      ? apexTopic(topics.map(t=>t.title),guidance.apex.priorities,job.batch,guidance.focus,guidance.apex.recallDue)
      : job.batch===0 ? guidance?.focus : undefined;
    // A shared parent subject can cover multiple independently assessed sections.
    for(const candidate of section.scope ? [] : focusFirst(topics,start,focus).slice(0,32)) {
      excerpt=await getOfficialSyllabusExcerpt(exam.id,subject.id,candidate.title,candidate.description,candidate.chapter.title,subject.name,exam.code);
      if(excerpt) { topic=candidate.title; topicId=candidate.id; break; }
    }
    if (!excerpt && job.part==="DEGREE_PRELIM") {
      const profile = section.name==="Regional Language" && job.targetId
        ? await prisma.candidateExamTarget.findUnique({where:{id:job.targetId},select:{user:{select:{preferredLanguage:true}}}})
        : null;
      const preferred = profile?.user.preferredLanguage || "Malayalam";
      const language = regionalLanguage(preferred);
      const headings=["HISTORY","GEOGRAPHY","ECONOMICS","CIVICS","INDIAN CONSTITUTION","ARTS, SPORTS","COMPUTER SCIENCE","SCIENCE AND TECHNOLOGY","SIMPLE ARITHMETIC","GENERAL ENGLISH",language];
      const docs=await getSyllabusDocuments(exam.id,null,exam.code);
      const doc=docs.find(d=>/degree.level.*prelim/i.test(d.label));
      if(doc) {
        const lines=doc.content.split("\n");
        const offset=lines.findIndex(l=>l.trim().toUpperCase().startsWith(headings[job.section].toUpperCase()) && /marks/i.test(l));
        if (offset>=0) {
          const next=lines.slice(offset+1).findIndex(l=>headings.concat(["Malayalam","Tamil","Kannada"]).some(h=>l.trim().toUpperCase().startsWith(h.toUpperCase())) && /marks/i.test(l));
          topic=section.name==="Regional Language" ? language+" language" : section.name;
          const instruction=section.name==="Regional Language" ? " Write the stem and all answer choices in "+language+"." : "";
          excerpt={text:lines.slice(offset,next<0?undefined:offset+next+1).join("\n").slice(0,5000)+instruction,sources:[{label:doc.label,url:doc.url}]};
        }
      }
    }
    if (!excerpt && section.scope && blueprint?.sourceUrl) {
      topic=section.name;
      excerpt={text:section.scope,sources:[{url:blueprint.sourceUrl,label:blueprint.name}]};
    }
    if (!excerpt && section.name) {
      const documents=await getSyllabusDocuments(exam.id,subject.id,exam.code);
      const terms=[section.name,subject.name].map(label=>label.toLowerCase().trim()).filter(label=>label.length>=4);
      for(const doc of documents) {
        const content=doc.content.replace(/[ \t]+/g," "), lower=content.toLowerCase();
        const term=terms.find(term=>lower.includes(term));
        if(!term) continue;
        const offset=lower.indexOf(term);
        topic=section.name;
        const text=content.slice(Math.max(0,offset-160),offset+1200);
        excerpt={text:"The authority identifies this section: "+text+"\nWrite practice only on the named section. The source defines the scope; do not attribute a more detailed syllabus to the authority.",sources:[{url:doc.url,label:doc.label}]};
        break;
      }
    }
    if (!excerpt) throw new Error("Verified syllabus passage unavailable for this section");
    scope = excerpt.text.slice(0, 5000);
    if (section.scope && !scope.includes(section.scope)) scope = section.scope + "\n" + scope;
    references = excerpt.sources.map(s => s.url);
    const past = await prisma.question.findMany({where:{subjectId:subject.id,sourceType:"PREVIOUS_YEAR",reviewStatus:"REVIEWED",active:true,exams:{some:{examId:exam.id}}},orderBy:[{sourceYear:{sort:"desc",nulls:"last"}},{id:"asc"}],take:4,select:{text:true,source:true,sourceYear:true}});
    previous=past.map(q=>[q.sourceYear,q.text.slice(0,600)].filter(Boolean).join(" "));
    const docs=await prisma.syllabusSource.findMany({where:{examId:exam.id,kind:"PYQ",status:"IMPORTED",content:{not:null},
      // Answer keys are official reference documents, never generation prompts.
      NOT:{label:{contains:"answer key",mode:"insensitive"}}},orderBy:{fetchedAt:"desc"},take:3,select:{content:true,url:true}});
    for(const doc of docs) {
      const raw=doc.content ?? "", at=raw.toLowerCase().indexOf(topic.toLowerCase());
      if(at>=0) { previous.push(raw.slice(Math.max(0,at-180),at+850)); references.push(doc.url); }
    }
  }
  const teaching = guidance?.teaching;
  let history = await exposureHistory(job);
  let repeat = !verifiedRollout() && subject && section && !section.sharedStem && !section.response && exam?.code!=="NATA" && job.level ? eligibleRepeat(history, job, subject.id, section.name, examLevels[job.level].difficulty) : undefined;
  if (repeat && job.level) {
    const cutoff = addDays(new Date(job.day+"T00:00:00Z"),-7).toISOString().slice(0,10);
    const recentStems = history.filter(q=>q.lastDay>=cutoff).map(q=>q.text);
    const candidate = await prisma.question.findUniqueOrThrow({where:{id:repeat.id},include:{options:{orderBy:{order:"asc"}}}});
    const options = candidate.options.map(o=>o.text);
    const choices = candidate.options.flatMap((o,i)=>o.isCorrect?[i]:[]);
    const stored = {text:candidate.text,type:candidate.type,options,choices,numeric:candidate.numericalAnswer ?? undefined,explanation:candidate.explanation ?? ""};
    const image = await prisma.questionFigure.findUnique({where:{questionId:candidate.id},select:{png:true}});
    const [valid, novel] = await Promise.all([
      reviewQuestions("stored",[stored],q=>q,scope+"\n"+examLevels[job.level].instruction,job.examId,null,image ? Buffer.from(image.png).toString("base64") : undefined),
      checkQuestionNovelty([stored],recentStems,job.examId),
    ]);
    if (!valid.ok || !novel.length || (job.kind!=="NUMERICAL" && options.length!==(section?.options ?? 4))) repeat = undefined;
  }
  const rankingHistory = async (db:Prisma.TransactionClient = prisma) => (await db.paperPreparation.findMany({
    where:{day:{gte:addDays(new Date(job.day+"T00:00:00Z"),-14).toISOString().slice(0,10),lte:job.day},kind:"RANKING",written:{gt:0}},select:{items:true}
  })).flatMap(r=>Array.isArray(r.items)?(r.items as unknown as MarkedWeeklyQuestion[]).map(q=>q.text):[]);
  const priorIds = new Set<string>();
  if (ranking) {
    const previousPapers = await prisma.weeklyRankPaper.findMany({where:{day:{lt:job.day}},select:{questions:true}});
    for (const p of previousPapers) if (Array.isArray(p.questions)) {
      for (const q of p.questions as unknown as MarkedWeeklyQuestion[]) priorIds.add(q.id);
    }
  }
  const recent=ranking ? await rankingHistory() : history.map(q => q.text);
  const sameTopic = topicId ? await prisma.question.findMany({
    where:{topicId, active:true, exams:{some:{examId:job.examId}}},
    orderBy:[{createdAt:"desc"},{id:"asc"}], take:12, select:{text:true},
  }) : [];
  const avoid = [...new Set([...sameTopic.map(q=>q.text), ...recent])].slice(0,24);
  // NATA draws from a mix of independently checked difficulty levels.
  const adaptive = exam?.code==="NATA" && !section?.response;
  const level = adaptive ? (["BEGINNER","INTERMEDIATE","ADVANCED"] as const)[job.batch%3] : job.level ?? undefined;
  const recentExamples=avoid.map(s=>s.slice(0,400));
  let questions=section?.response && blueprint && level
    ? await writeOpenPrompt({examId:job.examId,paper:blueprint.name,section:section.name,kind:section.response,
      marks:section.marksPerQuestion,syllabus:scope,level,teaching,recent:recentExamples})
    : await writeDailyBatch({teaching,sharedStem:section?.sharedStem,textOnly:section?.sharedStem,format:blueprint && section ? {
    paper:blueprint.name, questionCount:blueprint.totalQuestions, totalMarks:blueprint.totalMarks, durationMinutes:blueprint.durationMinutes,
    sectionCount:section.questionCount, options:section.options ?? 4, blocks:adaptive ? undefined : blueprint.blocks, correct:section.marksPerQuestion, incorrect:-section.negativeMarks, blank:0, source:blueprint.sourceUrl,
  } : undefined,level,examId:job.examId,exam:exam?.name ?? "Platform Ranking Test",section:section?.name ?? "General aptitude",topic,
    count:count-(repeat ? 1 : 0),kind:ranking?"SINGLE_CHOICE":job.kind,syllabus:scope,references,previous,recent:recentExamples,
    questionFocus:!ranking && !job.written && !job.failures && job.batch % 5 === 0 && count > 1
      ? "If appropriate for the syllabus topic, include one original question requiring interpretation of a labelled graph or diagram. Otherwise use text only."
      : questionFocus[(job.batch + job.written + job.failures) % questionFocus.length]});
  questions = await checkQuestionNovelty(questions, recent, job.examId);
  const checked = new Set(recent);
  for (;;) {
    const changes = await prisma.$transaction(async tx=>{
      // Serialize the short publication step, then review any concurrent additions outside the lock.
      const scope = ranking ? "weekly-ranking" : "daily/" + job.examId + "/" + (await tx.candidateExamTarget.findUniqueOrThrow({where:{id:job.targetId!},select:{userId:true}})).userId;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${scope},0))`;
      const locked=await tx.$queryRaw<{id:string}[]>`SELECT id FROM "PaperPreparation" WHERE id=${job.id} AND lease=${lease} FOR UPDATE`;
      if(!locked.length) return [];
      history = ranking ? [] : await exposureHistory(job, tx);
      const current = ranking ? await rankingHistory(tx) : history.map(q => q.text);
      const delta = current.filter(stem => !checked.has(stem));
      if (delta.length) return delta;
      let added=0;
      if (repeat && job.sittingKey && subject && section && job.level) {
        const eligible = eligibleRepeat(history.filter(q => q.id===repeat!.id),job,subject.id,section.name,examLevels[job.level].difficulty);
        if (eligible) {
          await tx.question.update({where:{id:eligible.id},data:{tags:{push:"scheduled:"+job.sittingKey}}});
          added++;
        }
        repeat = undefined;
      }
      const items=Array.isArray(job.items)?job.items as unknown as MarkedWeeklyQuestion[]:[];
      const stemId = (text:string) => digest(text.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu," ").trim());
      if (ranking) for (const text of current) priorIds.add(stemId(text));
      for(const q of questions.slice(0,count-added)) {
        const checksum=stemId(q.text);
        if(ranking) {
          if(q.image || priorIds.has(checksum)) continue;
          priorIds.add(checksum);
          items.push({id:checksum,text:q.text,choices:q.options.map((text,i)=>({id:String(i),text})),correctId:String(q.choices[0])}); added++; continue;
        }
        const id=randomUUID(), marks=section!.marksPerQuestion||1, negativeMarks=section!.negativeMarks;
        const inserted=await tx.question.createMany({data:[{id,code:"EVA-"+checksum.slice(0,24),checksum,text:q.text,subjectId:subject!.id,topicId,type:section!.response ?? (job.kind==="NUMERICAL"?"NUMERICAL":job.kind==="MULTIPLE_CHOICE"?"MULTIPLE_CHOICE":"SINGLE_CHOICE"),
          numericalAnswer:q.numeric,difficulty:q.difficulty,status:"PUBLISHED",active:true,sourceType:"AI_GENERATED",source:references.join(" "),syllabusRef:topic,
          explanation:q.explanation,reviewStatus:"REVIEWED",approvedAt:new Date(),marks,negativeMarks,figureAlt:q.image?q.diagram!.alt:null,
          tags:[...(job.sittingKey ? ["scheduled:"+job.sittingKey] : []),"eva-reviewed","day:"+job.day,"sitting:"+job.part+"/"+job.slot,"section:"+job.section]}],skipDuplicates:true});
        if(!inserted.count) continue;
        if(q.image) await tx.questionFigure.create({data:{questionId:id,png:new Uint8Array(Buffer.from(q.image,"base64"))}});
        if(q.options.length) await tx.questionOption.createMany({data:q.options.map((text,i)=>({questionId:id,code:String.fromCharCode(65+i),text,order:i,isCorrect:q.choices.includes(i)}))});
        await tx.questionExam.create({data:{questionId:id,examId:job.examId,status:"PUBLISHED",active:true,marks,negativeMarks,category:section!.name}});
        // writeDailyBatch requires an independent, blind answer match before publication.
        if(verifiedRollout() && !q.image){
          const row=await tx.question.findUniqueOrThrow({where:{id},select:bankFields});
          const fingerprint=bankFingerprint(row);
          if(fingerprint) await tx.questionBankCheck.create({data:{questionId:id,fingerprint,
            reviewer:economy,auditId:"publication/"+id,passed:true}});
        }
        added++;
      }
      if(!added || (section?.sharedStem && added !== 2)) throw new Error("No unique approved questions");
      const written=job.written+added;
      await tx.paperPreparation.update({where:{id:job.id},data:{written,state:written>=job.quantity?"ready":"pending",lease:null,availableAt:new Date(),failures:0,detail:null,...(ranking?{items}: {})}});
      return [];
    });
    if (!changes.length) break;
    if (repeat && !(await checkQuestionNovelty([repeat], changes, job.examId)).length) repeat = undefined;
    questions = await checkQuestionNovelty(questions, changes, job.examId);
    for (const stem of changes) checked.add(stem);
  }
}

let pendingSchedule=false, workers=0;
async function claimWork(limit:number) {
  const now=new Date(),day=localDateKey(now),lease=randomUUID(),until=minutes(8);
  const rows=await prisma.$queryRaw<PaperPreparation[]>`
    UPDATE "PaperPreparation" SET lease=${lease},"availableAt"=${until}
    WHERE id IN (SELECT id FROM "PaperPreparation" WHERE state='pending' AND "availableAt"<=${now}
      AND (("sittingKey" IS NOT NULL AND day>=${day} AND "opensAt"<=${new Date(+now+PREPARATION_MS)}) OR (kind='SOURCES' AND day=${day})
        OR kind='DIAGNOSTIC' OR (kind='RANKING' AND day=${sundayWindow(now).latest} AND "opensAt"<=${now}))
      ORDER BY "opensAt" ASC NULLS LAST,batch,section,id FOR UPDATE SKIP LOCKED LIMIT ${limit}) RETURNING *`;
  return rows;
}

async function finishClaim(job:PaperPreparation) {
  const lease=job.lease;
  if(!lease) return;
  try { await withPreparation(job,()=>prepareBatch(job,lease)); }
  catch(error) {
    const failures=job.failures+1;
    const diagnostic=job.kind==="DIAGNOSTIC";
    const unavailable=error instanceof Error && error.message.startsWith("Verified syllabus");
    const attempts=error instanceof BudgetError?1:diagnostic?(unavailable?1:2):6;
    const detail=diagnostic?job.detail:error instanceof BudgetError?"Provider budget unavailable":error instanceof Error && /^(Exam section|Verified syllabus|Question author:|Answer reviewer:|No questions|No unique|Figure provider HTTP)/.test(error.message) ? error.message : "Provider or storage temporarily unavailable";
    await prisma.paperPreparation.updateMany({where:{id:job.id,lease},data:{lease:null,failures,detail,state:failures>=attempts?"failed":"pending",availableAt:new Date(Date.now()+Math.min(300,10*2**(failures-1))*1000)}});
    logger.warn({kind:job.kind,failures},"Scheduled exam preparation deferred");
  }
}
export function startPaperPreparation() {
  async function schedule() {
    if(pendingSchedule) return;
    pendingSchedule=true;
    if(!inventoryOnly()) try { await scheduleRanking(); } catch { logger.warn("Unable to schedule Ranking Test"); }
    try { await schedulePapers(); await refundUnavailablePapers(); } catch { logger.warn("Unable to check exam schedules"); } finally { pendingSchedule=false; }
  }
  let claiming=false;
  async function work() {
    if(inventoryOnly() || claiming || workers>=8) return;
    claiming=true;
    try {
      const rows=await claimWork(8-workers);
      for(const job of rows) {
        workers++;
        void finishClaim(job).catch(()=>logger.warn("Unable to finish scheduled exam work")).finally(()=>{workers--;});
      }
    } catch { logger.warn("Unable to claim scheduled exam work"); }
    finally { claiming=false; }
  }
  const prune = () => pruneExposureReferences(localDateKey(new Date())).catch(()=>logger.warn("Unable to prune old paper references"));
  void prune(); setInterval(prune,3600000).unref();
  void schedule(); setInterval(()=>void schedule(),10000).unref(); setInterval(work,4000).unref();
}
