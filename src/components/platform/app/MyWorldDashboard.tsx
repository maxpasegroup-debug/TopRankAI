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
  const preview = book.dreams.slice(0, 3);
  if (dream && preview.length === 3 && !preview.some(d => d.code === dream.code)) {
    preview[2] = dream;
  }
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
  const assessment = result ?? resultOf(general);
  const score = latest ? { correct: latest.correctCount, total: latest.correctCount + latest.incorrectCount } : assessment;
  const percent = score && score.total > 0 ? Math.round(100 * score.correct / score.total) : null;
  const exam = dream?.exam.shortName || dream?.exam.name;
  const assessmentHref = generalDone && !dream ? "/app/dream-book" : checkHref(scope);
  const assessmentAction = !generalDone && !general ? "Start my assessment"
    : !dream && generalDone ? "Choose a dream" : examUnavailable ? "See my general results"
    : check?.submittedAt ? "Review my assessment" : check ? "Continue assessment" : "Open exam assessment";

  return <div className="learning-grid">
    <section className="world-card learning-lead">
      <h2><span><Icon name="target" /></span>My Assessment</h2>
      <p>{!generalDone ? "Find your starting point with a few questions on reasoning, reading and attention." :
        !dream ? "Your general assessment is saved. Choose an exam for a subject assessment." :
        examUnavailable ? "Your general results are ready to review while the exam quiz is unavailable." :
        !result ? "See which subjects to focus on for " + exam + "." :
        result.focus ? "Your latest check points to " + result.focus + ". Review the explanation and try a fresh question." :
        "You answered every question correctly on your latest check."}</p>
      <div className="world-actions">
        <Link className="tp-btn" href={assessmentHref}>{assessmentAction} <Icon name="arrow-right" size={16} /></Link>
        {!paid && <Link href="/app/intro" className="world-action">Try intro mock</Link>}
      </div>
    </section>
    <section className="world-card world-dreams">
      <h2><span><Icon name="book" /></span>My Dreams</h2>
      {book.dreams.length ? <ul className="learning-dreams">
        {preview.map(d => <li key={d.code}>
          <Link href={"/app/dream-book?edit=" + encodeURIComponent(d.code)}
            aria-label={"Edit " + (d.exam.shortName || d.exam.name)} aria-current={d.code === dream?.code || undefined}>
            <strong>{d.exam.shortName || d.exam.name}</strong>
            <small>{d.date ? formatDate(new Date(d.date+"T12:00Z")) : "Set target date"}</small>
            <Icon name="edit" size={16} />
          </Link>
        </li>)}
      </ul> : <p>Pick your exam and set a target date. Each dream has its own schedule and difficulty.</p>}
      <div className="world-actions">
        <Link className="world-action" href="/app/dream-book">{book.dreams.length > preview.length ? `View all ${book.dreams.length} dreams` : "Open Dream Book"} <Icon name="arrow-right" size={16} /></Link>
        <Link className="world-action" href="/app/dream-book?add=1"><Icon name="plus" size={16} /> Add a dream</Link>
      </div>
    </section>
    <section className="world-card world-goals">
      <h2><span><Icon name="calendar" /></span>My Goals</h2>
      {style && !dream?.waitingForResult && <p><strong>From your exam check-in</strong> · {coachingTips[style]}</p>}
      {overdue && !dream?.waitingForResult && <p>Welcome back. Your last completed paper was {daysSincePaper} days ago.</p>}
      {dream?.waitingForResult ? <>
        <p>Your daily papers for {exam} are paused while you wait for your result.</p>
        <div className="world-actions"><Link className="world-action" href="/app/dream-book">Manage my dream <Icon name="arrow-right" size={16} /></Link></div>
      </> : next && dream ? <>
        <p><strong>{next.title}</strong> · {next.status === "In progress" ? "Continue from your saved answer." : next.detail}</p>
        <div className="world-actions"><SessionAction session={next} code={dream.code} dailyCode={dream.exam.code} /></div>
      </> : <>
        <p>{due ? "Your next assessment opens "+formatDateTime(due)+" IST." :
          result?.focus ? "Review the missed step in "+result.focus+"." :
          overdue ? "Review your last paper and choose one idea to practise today." :
          !dream ? "Set a daily paper target and choose when to practise." :
          !generalDone ? "Complete your starting assessment, then choose a topic to practise." :
          "Pick one topic from your assessment to practise today."}</p>
        <div className="world-actions">
          <Link className="world-action" href={overdue && latest?.dailyExamId ? "/app/daily/"+latest.dailyExamId+"/result" :
            !dream ? "/app/dream-book?add=1" : checkHref(scope)}>
            {overdue && latest?.dailyExamId ? "Review last paper" : !dream ? "Set my target" : "Open my next step"} <Icon name="arrow-right" size={16} />
          </Link>
        </div>
      </>}
    </section>
    <section className="world-card world-progress">
      <h2><span><Icon name="chart" /></span>My Progress</h2>
      {score ? <div className="world-score">
        {percent !== null && <div className="world-meter">
          <svg viewBox="0 0 80 80" aria-hidden="true">
            <circle cx="40" cy="40" r="35" />
            <circle cx="40" cy="40" r="35" pathLength="100" strokeDasharray={percent + " 100"} />
          </svg>
          <strong>{percent}%</strong>
        </div>}
        <div>
          <strong>{latest ? "Latest paper" : result ? "Exam assessment" : "General assessment"}</strong>
          <p>{score.total ? score.correct + " of " + score.total + (latest ? " attempts correct" : " correct") : "No questions attempted"}</p>
          {previousAccuracy !== null && latestAccuracy !== null && <p>Previous paper · {previousAccuracy}% accuracy</p>}
        </div>
      </div> : <p>Your first assessment will show your accuracy and the topics to work on next.</p>}
      <div className="world-actions">
        {paid ? <Link className="world-action" href="/app/evolution">See my training history <Icon name="arrow-right" size={16} /></Link>
          : <Link className="world-action" href={checkHref(result ? scope : GENERAL)}>{score ? "Review results" : "View assessment"} <Icon name="arrow-right" size={16} /></Link>}
      </div>
    </section>
  </div>;
}
