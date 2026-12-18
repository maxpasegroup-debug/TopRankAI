import Link from "next/link";
import {prisma} from "@/server/db";
import {getDreamBook} from "@/server/platform/studio-dreams";
import {requireStudyUser} from "@/server/platform/study-access";
import {coachAction} from "@/server/actions/coaching-cycle";
import {getPlan,freshItem,itemHash} from "@/server/platform/coaching-programme";
import {GoalPicker} from "@/components/platform/app/StudioLayout";
import {reflections} from "@/shared/coaching-cycle";
import {calendarDay} from "@/shared/study-calendar";
import {recordingCategory} from "@/shared/audio-categories";
import styles from "./programme.module.css";

export const metadata={title:"My coaching plan"};
const notices:Record<string,string>={
  changed:"Your plan or question changed. Review the current recommendation below.",
  reason:"Choose what happened, or select I’m unsure.",
  unavailable:"There’s no fresh reviewed question matching this topic yet. Review the explanation or try another topic. No result was recorded.",
  saved:"Study preferences saved.",
  answer:"Choose an answer to finish this check.",
};
const date=(value:string)=>new Date(value).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});

export default async function Coach({searchParams}:{searchParams:Promise<{notice?:string;topic?:string}>}){
  const user=await requireStudyUser();
  const book=await getDreamBook(user.id);
  const [state,params]=await Promise.all([getPlan(prisma,user.id,book),searchParams]);
  if(!state)return <section className="studio-panel"><h1>My coaching plan</h1>
    {book.active?.target?<><p>Personal study plans are available with Standard or Pro.</p><Link className="tp-btn" href="/app/subscriptions">See plans</Link></>:
      <><p>Choose a supported exam and a schedule to start.</p><Link className="tp-btn" href="/app/dream-book">Open Dream Book</Link></>}</section>;
  const {dream,tier,plan,profile,day}=state;
  const pro=tier==="pro", examId=dream.exam.id;
  const {verified,days,phase,advice,blocks}=plan;
  const pending=profile.history.find(h=>h.correct===null && profile.topics.some(t=>t.key===h.concept));
  const focus=profile.topics.find(t=>t.key===pending?.concept)??profile.topics.find(t=>t.ready&&t.sourceId===params.topic)??plan.current;
  const item=pending&&focus?await freshItem(prisma,user.id,state,focus,pending.questionId):null;
  const valid=item && pending && itemHash(item)===pending.version;
  const latest=profile.history.find(h=>h.submittedAt);
  const result=latest&&params.notice==="result"?await prisma.question.findUnique({where:{id:latest.questionId,active:true,status:"PUBLISHED",reviewStatus:"REVIEWED"},select:{explanation:true,options:{where:{active:true,isCorrect:true},select:{text:true}}}}):null;
  const completed=profile.history.filter(h=>h.submittedAt&&calendarDay(h.submittedAt,book.timezone)===day).length;
  const due=profile.topics.filter(t=>t.ready);
  const correction=focus&&focus!==plan.current?"/app/coach?topic="+encodeURIComponent(focus.sourceId)+"#correction":"#correction";
  const canTrain=!dream.waitingForResult && !dream.target?.needsPaperChoice && (days===null||days>=0);
  const saved=profile.preference;
  const recent=await prisma.audioSession.findFirst({where:{userId:user.id,completedAt:null,recording:{published:true}},select:{recording:{select:{topic:true,title:true,id:true}}},orderBy:{lastPlayedAt:"desc"}});
  const audio=pro?recent?.recording??await prisma.studioRecording.findFirst({where:{published:true,url:{not:""},topic:{contains:profile.unanswered?"Time Management":profile.queue?"Memory":"Focus"}},select:{id:true,title:true,topic:true}}):null;
  const notice=Object.prototype.hasOwnProperty.call(notices,params.notice??"")?notices[params.notice!]:null;
  return <main className={styles.page}>
    <header className={styles.hero}>
      <div><small>{pro?"EVA Apex · Examination coach":"EVA Focus · Personal tutor"} · {date(day)}</small>
        <h1>{pro?"Today’s training":"Your study plan"}</h1>
        <p>{dream.exam.shortName||dream.exam.name}{days!==null&&days>=0?" · "+(days===0?"Exam day":days+" days left"):""}</p></div>
      <GoalPicker book={book}/>
    </header>
    {notice && <p className={styles.alert} role="status">{notice}</p>}
    {!canTrain ? <section className={styles.panel}><h2>Update your dream</h2><p>{dream.waitingForResult?"This dream is waiting for results.":dream.target?.needsPaperChoice?"Choose your paper before training.":"The target date has passed."}</p>
      <Link className="tp-btn" href="/app/dream-book">Open Dream Book</Link></section>:<>
    <div className={styles.columns}>
      <section className={styles.panel}><small>{pro?phase:"Recommended activities"} · {blocks.reduce((s,b)=>s+b.minutes,0)} min</small>
        <h2>{plan.paused?"Paused until "+date(saved!.resumeDay!):pro?"Your next steps":"Choose where to start"}</h2>
        {!plan.paused && <><p>{pro?advice:"Review these suggestions and save your time and goal to accept the plan."}</p>
          {!!profile.missed&&<p>{profile.missed} missed or expired papers this week. Start with one short task. You don’t need to double today’s workload.</p>}
          {blocks.map(b=><Link className={styles.row} key={b.href} href={b.href==="#correction"?correction:b.href}>
            <strong>{b.title}</strong><span>{b.minutes} min →</span></Link>)}
          {!blocks.length&&<p>Your study time is allocated to other exams. Adjust their schedules in My coaching plan first.</p>}
          <p className={styles.hint}>Time estimates are for planning. Training Arena confirms paper availability and any cost before you start.</p>
          {audio&&<Link className="tp-btn tp-btn-ghost" href={"/app/brain?view=audio&category="+recordingCategory(audio.topic)+"&listen="+encodeURIComponent(audio.id)+"#listen"}>{recent?"Resume":"Try"} · {audio.title}</Link>}
        </>}
      </section>
      <section className={styles.panel}><small>Recorded performance</small><h2>{profile.accuracy===null?"No scored paper yet":profile.accuracy+"% accuracy"}</h2>
        <p>{profile.papers} recent papers · {profile.unanswered} unanswered{profile.timing?" · "+profile.timing+" sec per attempt":""}</p>
        <div className={styles.stats}><span><b>{due.length}</b>Topics due</span><span><b>{completed}</b>Checks today</span><span><b>{profile.queue}</b>Revisions due</span></div>
        <form action={coachAction} className={styles.form}>
          <input type="hidden" name="exam" value={examId}/>
          <label>Score or rank goal (optional)<input className="tp-input" name="goal" maxLength={100} placeholder="My target" defaultValue={saved?.goal}/></label>
          <label>Daily minutes · {state.remaining} available<input className="tp-input" type="number" name="minutes" min="1" max={state.remaining} required defaultValue={Math.min(plan.minutes,state.remaining)}/></label>
          <label>Schedule<select className="tp-input" name="pause" defaultValue={0}>
            <option value={0}>{plan.paused?"Resume today":"Keep active"}</option><option value={1}>Move to tomorrow</option><option value={3}>Pause for 3 days</option><option value={7}>Pause for a week</option></select></label>
          <button className="tp-btn" name="action" value="schedule" disabled={!state.remaining}>{pro?"Save schedule":"Accept plan"}</button>
        </form>
      </section>
    </div>
    <section id="correction" className={styles.panel}>
      <small>Correction & recall · {tier==="pro"?"Managed follow-up":"Guided practice"}</small>
      {latest && params.notice==="result" && <div className={styles.alert} role="status">
        <strong>{latest.correct?latest.stage?"Delayed recall passed":"First check passed":"Review this concept again"}</strong>
        {result?.options.length===1&&<p>Correct answer · {result.options[0].text}</p>}<p>{result?.explanation}</p>{latest.dueDay && <p>Next check · {date(latest.dueDay)}</p>}
      </div>}
      {plan.paused?<p>Resume your schedule to continue.</p>:!focus?<><h2>No corrections due</h2><p>Missed or skipped questions with a named topic and a solution can start a new review.</p>
        <Link className="tp-btn tp-btn-ghost" href="/app/assessment">My Assessment</Link></>:
        <><h2>{focus.topic}</h2><p>{focus.subject} · {focus.misses} missed or skipped · {focus.stage?"Delayed recall":"Corrective practice"}</p>
        <form action={coachAction} className={styles.form}>
          <input type="hidden" name="exam" value={examId}/><input type="hidden" name="source" value={focus.sourceId}/>
          {pending?<><input type="hidden" name="drill" value={pending.id}/>
            {valid&&item?<><h3>{item.stem}</h3>
              {item.options.map((choice,index)=><label key={index} className={styles.choice}><input type="radio" required name="choice" value={index}/>{choice}</label>)}</>:
              <p>This question is no longer eligible. Clear it and try a fresh one.</p>}
            <button className="tp-btn" name="action" value="answer">{valid?"Check my answer":"Refresh question"}</button>
          </>:<>
            {focus.stage===0&&<><p>{focus.stem}</p><p className={styles.alert}>{focus.explanation}</p></>}
            <label>{focus.stage?"How are you approaching this check?":"What happened last time?"}
              <select className="tp-input" name="reflection" required defaultValue={focus.stage?"I’m unsure":""}><option value="" disabled>Select a reason</option>
              {reflections.map(r=><option key={r}>{r}</option>)}</select></label>
            <button className="tp-btn" name="action" value="begin">Find a fresh question</button>
          </>}
        </form>
        {params.notice==="unavailable"&&<Link className="tp-btn tp-btn-ghost" href="/app/eva">Ask EVA for an explanation</Link>}</>}
      {profile.topics.slice(0,12).map(t=><div key={t.key} className={styles.row}><strong>{t.topic}</strong><span>{t.status}{t.due?" · "+date(t.due):""}</span>
        {t.ready&&!pending&&t!==focus&&!plan.paused&&<Link className="tp-btn tp-btn-ghost" href={"/app/coach?topic="+encodeURIComponent(t.sourceId)+"#correction"}>Review</Link>}</div>)}
    </section>
    {pro&&<section className={styles.panel}><small>Exam strategy · {phase}</small><h2>{saved?.goal||"Your preparation milestones"}</h2>
      <p>This week · {due.length?"Correct "+due.length+" due topics, then check them on fresh examples.":"Review a timed set and use any misses to plan your next revision."}</p>
      <p>{days!==null&&days<=30?"Before the exam":"This month"} · {days!==null&&days<=7?"Revisit familiar errors and protect time for rest.":"Compare two papers with the same marking scheme. Check for fewer repeated mistakes before increasing difficulty."}</p>
      {verified?<><h3>{verified.name} · {verified.totalQuestions} questions · {verified.durationMinutes} minutes</h3>
        {verified.sections.map((s,i)=><p key={i}>{s.name} · {s.questionCount} questions · +{s.marksPerQuestion} correct · {s.negativeMarks?"−"+Math.abs(s.negativeMarks)+" wrong. Flag uncertain items before committing.":"No penalty for a wrong answer."}</p>)}
        {verified.blocks?.map((b,i)=><p key={i}>Block {i+1} · {b.questions} questions in {b.minutes} minutes</p>)}
        <p>{profile.loss>0?"Recorded negative marks lost · "+profile.loss.toFixed(2)+". ":""}Reserve review time within each timed section. Follow the paper instructions for optional questions and partial credit.</p>
        {verified.sourceUrl&&<a className="tp-btn tp-btn-ghost" href={verified.sourceUrl}>Exam source ↗</a>}</>:<p>Timing advice needs a verified paper format. Continue with assessment review.</p>}</section>}
    </>}
    <Link className="tp-btn tp-btn-ghost" href="/app/evolution">My Evolution →</Link>
  </main>
}
