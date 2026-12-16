import { examDayStyle } from "@/server/platform/exam-day";
import { coachingTips } from "@/shared/exam-day";
import Link from "next/link";
import { Icon } from "../Icon";
import type { Book } from "./StudioLayout";
import { SessionAction } from "./StudioMission";
import { prisma } from "@/server/db";
import { getTrainingSessions } from "@/server/platform/studio-training";
import { checkHref, examCheckItems, GENERAL, latestCheck, resultOf, nextCheckDate } from "@/server/platform/learning-check";
import { formatDate, formatDateTime, localDateKey } from "@/server/platform/utils";

export async function MyWorldDashboard({book,userId,paid}:{book:Book;userId:string;paid:boolean}) {
  const dream = book.active;
  const target = dream?.target;
  const [general,diagnostic,sessions,papers,style] = await Promise.all([
    latestCheck(userId,GENERAL),
    dream ? latestCheck(userId,dream.code) : null,
    target && paid ? getTrainingSessions(userId,target) : [],
    target && paid ? prisma.examAttempt.findMany({where:{userId,examId:target.examId,status:"SUBMITTED",dailyExam:{slot:{gte:0,lt:1000}}},orderBy:{submittedAt:"desc"},take:2,
      select:{submittedAt:true,correctCount:true,incorrectCount:true,dailyExamId:true}}) : [],
    examDayStyle(userId),
  ]);
  const result = resultOf(diagnostic);
  const next = sessions.find(s=>s.status==="In progress") ?? sessions.find(s=>s.purchase || s.status==="Ready");
  const generalDone = !!general?.submittedAt;
  const examUnavailable = generalDone && dream && !diagnostic && (await examCheckItems(prisma,userId,dream.exam.id,[],"",dream.level)).length < 3;
  const scope = generalDone && dream && !examUnavailable ? dream.code : GENERAL;
  const check = scope === GENERAL ? general : diagnostic;
  const lastPaperDay = papers[0]?.submittedAt && localDateKey(papers[0].submittedAt,book.timezone);
  const daysSincePaper = lastPaperDay ? Math.round((Date.parse(localDateKey(new Date(),book.timezone))-Date.parse(lastPaperDay))/86400000) : 0;
  const overdue = daysSincePaper > 1;
  const due = diagnostic && nextCheckDate(diagnostic);
  const latest = papers[0];
  const prior = papers[1];
  const accuracy=(p:typeof latest)=>p && p.correctCount+p.incorrectCount ? Math.round(100*p.correctCount/(p.correctCount+p.incorrectCount)) : null;
  const previousAccuracy=accuracy(prior), latestAccuracy=accuracy(latest);
  return <div className="learning-grid">
    <section className="world-card learning-lead"><h2><Icon name="target"/> My Assessment</h2>
      <p>{!generalDone ? "Start with a few questions about how you reason, read and notice details." :
        !dream ? "Your general assessment is saved. Choose a dream for a subject-specific starting point." :
        examUnavailable ? "Your general assessment is saved. You can review your answers while the exam-specific quiz is unavailable." :
        !result ? "Find your starting point in "+(dream.exam.shortName || dream.exam.name)+"." :
        result.focus ? "Your latest check points to "+result.focus+". Review the explanation and try a fresh question." : "You answered every question on your latest check correctly."}</p>
      <Link className="tp-btn" href={generalDone && !dream ? "/app/dream-book" : checkHref(scope)}>{!generalDone && !general ? "Start my assessment" : !dream && generalDone ? "Choose a dream" : examUnavailable ? "See my general results" : check?.submittedAt ? "Review my assessment" : check ? "Continue assessment" : "Open exam assessment"}</Link>
      {!paid && <Link href="/app/intro" className="world-link">Try the separate introductory mock</Link>}
    </section>
    <section className="world-card"><h2><Icon name="book"/> My Dreams</h2>
      {book.dreams.length ? <ul className="learning-dreams">{book.dreams.map(d=><li key={d.code}><Link href={"/app/dream-book?edit="+encodeURIComponent(d.code)}>{d.exam.shortName || d.exam.name}</Link><small>{d.date ? formatDate(new Date(d.date+"T12:00Z")) : "Target date open"}</small></li>)}</ul> : <p>Save an exam and choose when you want to be ready.</p>}
      <Link className="world-link" href="/app/dream-book">Open Dream Book →</Link>
    </section>
    <section className="world-card"><h2><Icon name="calendar"/> My Goals</h2>
      {style && !dream?.waitingForResult && <p><strong>From your exam check-in</strong> · {coachingTips[style]}</p>}
      {overdue && !dream?.waitingForResult && <p>Welcome back. Your last completed paper was {daysSincePaper} days ago.</p>}
      {dream?.waitingForResult ? <><p>Your daily papers for {dream.exam.shortName || dream.exam.name} are paused while you wait for your result.</p><Link className="world-link" href="/app/dream-book">Manage my dream →</Link></> : next && dream ? <><p>{next.status==="In progress" ? "Your paper is still open. Continue from your saved answer." : next.detail}</p><SessionAction session={next} code={dream.code} dailyCode={dream.exam.code}/></> :
       <><p>{due ? "Your next assessment opens "+formatDateTime(due)+" IST." : result?.focus ? "Review the missed step in "+result.focus+"." : overdue ? "Review your last paper and choose one idea to practise today." : "Complete your starting assessment, then choose one topic for your next session."}</p><Link className="world-link" href={overdue && latest?.dailyExamId ? "/app/daily/"+latest.dailyExamId+"/result" : checkHref(scope)}>Open my next step →</Link></>}
    </section>
    <section className="world-card"><h2><Icon name="chart"/> My Progress</h2>
      <p>{latest ? "On your latest paper you answered "+latest.correctCount+" of "+(latest.correctCount+latest.incorrectCount)+" attempted questions correctly." : result ? "On your latest diagnostic you answered "+result.correct+" of "+result.total+" correctly." : generalDone ? "You answered "+resultOf(general)?.correct+" of "+resultOf(general)?.total+" correctly on your general ability assessment." : "Your first completed assessment will appear here."}</p>
      {previousAccuracy!==null && latestAccuracy!==null && <p>Attempted-question accuracy moved from {previousAccuracy}% on the previous paper to {latestAccuracy}% on the latest.</p>}
      {paid && <Link className="world-link" href="/app/evolution">See my training history →</Link>}
      <Link className="world-link" href="/app/achievements">My achievements →</Link>
    </section>
  </div>;
}
