import {experiments} from "@/server/admin/review-gaps";
import Link from "next/link";
import type { EvaStudentReview } from "@/generated/prisma/client";
import { Icon } from "@/components/platform/Icon";
import { accuracy, changeInAccuracy, evidenceSchema, signals, validateAdvice } from "@/server/admin/eva-review";
import styles from "./review.module.css";

type Row = Pick<EvaStudentReview,"status"|"evidence"|"advice">;
const states:Record<string,[string,string]>={
  NEW:["New student","The first review will run after midnight IST."],
  QUEUED:["Scheduled","EVA will review this student shortly."],
  RUNNING:["In progress","EVA is preparing this student’s review."],
  NO_DATA:["No suggestion yet","EVA needs more recent activity to assess progress."],
  PAUSED:["Review paused","Check the shared AI budget and routing."],
  FAILED:["Review incomplete","EVA could not complete this review. The next daily review will run automatically."],
  UNAVAILABLE:["AI unavailable","The AI provider was unavailable during this review."],
};
export function StudentReview({name,review,signedUpToday}:{
  name:string;review?:Row;signedUpToday:boolean;
}) {
  const status=review?.status ?? (signedUpToday?"NEW":"QUEUED");
  const facts=review ? evidenceSchema.safeParse(review.evidence).data ?? null : null;
  let advice=null;
  if(review && facts && status==="READY"){
    // Isolate an invalid or outdated row from the other students on this page.
    try { advice=validateAdvice(review.advice,facts); } catch { /* show the incomplete state */ }
  }
  const idea=advice?.improvement;
  const [label,detail]=review && !facts ? states.FAILED : states[status] ?? states.FAILED;
  const score=facts && accuracy(facts.current);
  const trend=facts && changeInAccuracy(facts);
  const initials=name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join("").toUpperCase();
  return <article className={styles.student}>
    <header className={styles.top}>
      <div className={styles.identity}>
        <span className={styles.initials} aria-hidden>{initials}</span>
        <h2>{name}</h2>
      </div>
      <span className={styles.tag} data-idea={!!idea}>{idea ? signals[idea.signal][0] : advice ? "No change suggested" : label}</span>
    </header>
    <div className={styles.body}>
      {facts && (status!=="NO_DATA" || facts.active) && <section className={styles.results}>
        <h3>Performance</h3>
        <div className={styles.score}>
          {score===null ? <span>No scored practice yet</span> : <>
            <strong>{score}%</strong> accuracy
            {trend!==null && <span data-direction={Math.sign(trend)}>{trend===0?"Unchanged":(trend>0?"+":"")+trend+" percentage points"} vs last week</span>}
          </>}
        </div>
        <dl>
          <div><dt>Correct / attempted</dt><dd>{facts.current.correct} / {facts.current.attempted}</dd></div>
          <div><dt>Papers submitted</dt><dd>{facts.papers}</dd></div>
          {!!facts.skipped && <div><dt>Unanswered questions</dt><dd>{facts.skipped}</dd></div>}
          {!!facts.missed && <div><dt>Missed or expired papers</dt><dd>{facts.missed}</dd></div>}
          {!!facts.checks && <div><dt>Assessments submitted</dt><dd>{facts.checks}</dd></div>}
          {!!facts.assessments.attempted && <div><dt>Assessment answers correct</dt><dd>{facts.assessments.correct} / {facts.assessments.attempted}</dd></div>}
          {!!facts.goals && <div><dt>Goals completed</dt><dd>{facts.done} / {facts.goals}</dd></div>}
          {!!facts.due && <div><dt>Overdue revisions</dt><dd>{facts.due}</dd></div>}
          {!!facts.sessions && <div><dt>Study sessions</dt><dd>{facts.sessions}</dd></div>}
          {!!(facts.games || facts.retries) && <div><dt>Games solved / retries</dt><dd>{facts.games} / {facts.retries}</dd></div>}
        </dl>
        {facts.topic && <p><strong>{facts.topic.title}</strong> · {facts.topic.missed} incorrect across {facts.topic.papers} {facts.topic.papers===1?"paper":"papers"}</p>}
        {facts.exams.map((exam,index)=><p key={index} className={styles.exam}><strong>{exam.name}</strong>
          {exam.days!==null && (exam.days===0?" · Today":" · "+exam.days+" days left")}
          <br/>{exam.papers} {exam.papers===1?"paper":"papers"}{exam.score.attempted>0 && " · "+accuracy(exam.score)+"% accuracy"}</p>)}
      </section>}
      <section className={styles.notes}>
        {advice ? <>
          <div><h3>EVA’s assessment</h3><p>{advice.performance}</p></div>
          <div><h3>How to help {name.trim().split(/\s+/)[0]}</h3><p>{advice.nextStep}</p></div>
          <div className={styles.proposal}>
            <h3><Icon name="spark" size={16}/> What to improve on TopRank</h3>
            {idea ? <>
              <p>{idea.change}</p>
              <p><strong>Evidence</strong> · {experiments[idea.signal].evidence}</p>
              <p><strong>How to check progress</strong> · {idea.measure}</p>
            </> : <p>No suggestion yet. EVA found no clear need for a site change in this review.</p>}
          </div>
        </> : <div>
          {status!=="NO_DATA" && <h3>{label}</h3>}<p>{detail}</p>
          {["PAUSED","FAILED","UNAVAILABLE"].includes(status) && <Link className="tp-btn tp-btn-ghost tp-btn-sm" href="/admin/ai">Check AI usage</Link>}
        </div>}
      </section>
    </div>
  </article>;
}
