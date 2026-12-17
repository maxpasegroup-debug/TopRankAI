import Link from "next/link";
import { CoachingLine } from "@/components/platform/app/CoachingLine";
import { redirect } from "next/navigation";
import { prisma } from "@/server/db";
import { requireAuth } from "@/server/auth/session";
import { assertStudent } from "@/server/student/service";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { GENERAL, checkHref, itemsOf, resultOf } from "@/server/platform/learning-check";
import { beginDiscovery } from "@/server/actions/discovery";
import { discoveryFor, kindOf, prepare } from "@/server/platform/discovery";
import { activities, plusDays, runOf, type Answers } from "@/shared/discovery";
import { formatDate } from "@/server/platform/utils";
import { EVA } from "@/components/eva/eva-companion";
import { Interview, Prompt, Submit } from "./Conversation";
import { Report } from "./Report";
import "./discovery.css";

export const metadata={title:"My Assessment"};
const notices:Record<string,string>={
  unavailable:"EVA couldn’t prepare an AI interpretation. No credits were spent.",
  changed:"Your assessment options changed. Review them before continuing.",
  credits:"You need an active plan and enough credits for this activity. No credits were spent.",
  bank:"Fresh reviewed questions are unavailable for this check. Your previous results are safe.",
};
type Params={dream?:string;notice?:string;view?:string;report?:string;from?:string};
export default async function AssessmentPage({searchParams}:{searchParams:Promise<Params>}) {
  const user=await requireAuth();
  assertStudent(user);
  const [params,book]=await Promise.all([searchParams,getDreamBook(user.id)]);
  const scope=params.dream||book.active?.code||GENERAL;
  if(scope!==GENERAL && !book.dreams.some(d=>d.code===scope)) redirect("/app/dream-book");
  const state=await discoveryFor(user.id,book,scope);
  const {dream,active,completed,next,today,rules,profile}=state;
  const general=scope===GENERAL;
  const latest=completed[0];
  const prior=state.brain[0] && resultOf(state.brain[0]);
  const selected=completed.find(row=>row.id===params.report);
  const title=general?"Brain & study skills":dream!.exam.shortName||dream!.exam.name;
  const base=checkHref(scope);
  const view=params.view;
  const personal=checkHref(GENERAL)+"&view=personal";
  const returnDream=params.from ?? runOf(selected??active)?.returnDream;
  const exam=dream??book.dreams.find(d=>d.code===returnDream)??book.active;
  const brainLink=checkHref(GENERAL)+"&view=brain"+(exam?"&from="+encodeURIComponent(exam.code):"");
  const examLink=exam?checkHref(exam.code):undefined;
  const ready=!active && next.day<=today && (!dream?.date || dream.date>=today);
  const expired=dream?.date && (dream.date<today || (next.day>dream.date && !active));
  const examProfile=profile.exams[scope];
  const profileDue=profile.completed && plusDays(state.day(new Date(profile.completed)),rules.days.personal)<=today;
  const plan=runOf(latest)?.plan;
  const start=active?base+"&view=run":!profile.completed && !state.brain.length ? base+"&view=welcome" :
    !general && !examProfile?.completed ? base+"&view=checkin" : base+"&view=prepare";
  const dateText=(day:string)=>formatDate(new Date(day+"T12:00Z"));
  async function content() {
    if(selected) return <Report row={selected} state={state} examLink={examLink}/>;
    if(view==="run" && active) {
      const items=itemsOf(active),index=(active.answers as number[]|null)?.length??0,question=items[index];
      if(question) return <Prompt id={active.id} scope={scope} index={index} key={active.id+"-"+index} count={runOf(active)?.target??items.length}
        stem={question.stem} options={question.options} preview={question.preview} subject={question.subject}/>;
    }
    if(view==="personal" || (view==="checkin" && dream)) {
      const shared=view==="personal";
      const attempt=dream?.priorAttempt as {kind?:string;confidence?:string}|undefined;
      const filled:Answers={};
      if(shared && !profile.completed){
        for(const k of ["circumstances","challenge","format"] as const) if(prior?.[k]) filled[k]=prior[k]!;
      } else if(!shared && !examProfile?.completed) {
        if(attempt?.kind==="first") filled.attempt="First attempt";
        if(attempt?.confidence) filled.confidence=attempt.confidence;
      }
      const section=shared?profile:examProfile;
      const done=shared ? (state.brain.length ? base : brainLink) : ready?base+"&view=prepare":base;
      return <Interview scope={shared?GENERAL:scope} values={{...filled,...section?.answers}} start={section?.position??0} done={done} back={base}/>;
    }
    if(view==="welcome") return <section className="discovery-card discovery-intro">
      <div className="discovery-eva"><EVA compact state="encouraging"/>EVA</div>
      <h2>Let’s find your starting point, {user.name.split(/\s+/)[0]}.</h2>
      <p>Before we start your training, I’d like to understand you better. Let’s discover your strengths and the areas we can improve together.</p>
      <div className="discovery-row"><b>Getting to know you</b><span>Optional · 3–5 min</span></div>
      <div className="discovery-row"><b>Five brain challenges</b><span>5–10 min</span></div>
      <div className="discovery-row"><b>Exam diagnostic</b><span>20–45 min</span></div>
      <p>Each answer saves as you go. You can pause and come back later.</p>
      {state.tier!=="free" && <p>EVA uses AI to tailor coaching to your study preferences and results. This guidance is included.</p>}
      <div className="discovery-actions"><Link className="tp-btn" href={base+"&view=personal"}>Let’s talk</Link>
        <Link href={brainLink}>Skip to brain challenges</Link>
        {examLink && <Link href={examLink+"&view=checkin"}>Go to exam</Link>}</div>
    </section>;
    if((view==="prepare" || view==="brain") && ready) {
      const {run}=await prepare(prisma,state);
      const short=!general && run.target<25 && ["initial","additional","monthly","advanced","final"].includes(run.activity);
      return <section className="discovery-card discovery-intro">
        <div className="discovery-eva"><EVA compact state="curious"/>EVA · {title}</div>
        <h2>{run.target===0?"Waiting for reviewed questions":short?"Short academic sample":next.title}</h2>
        {run.target ? <form action={beginDiscovery}>
          <p><CoachingLine state={state} fallback={next.reason}/></p>
          <p>{run.target} {general?"activities":"questions"} · {general?"5–10":Math.min(45,Math.max(run.target>=25?20:1,Math.round(run.target*run.seconds/60)))} min · {run.cost?run.cost+" credits":"Free"}</p>
          {short && <p>There are fewer than 25 reviewed questions available. This free sample can guide practice while the full diagnostic is pending.</p>}
          {general && <p>Remember a picture sequence, scan for shapes, complete a pattern, reverse digits and recall an earlier image.</p>}
          {!general && <p>Each response is final once saved. You can leave questions unanswered. I’ll use these responses to suggest practice.</p>}
          {general && exam && <input type="hidden" name="from" value={exam.code}/>}
          <input type="hidden" name="scope" value={scope}/><input type="hidden" name="activity" value={run.activity}/><input type="hidden" name="cost" value={run.cost}/>
          {run.cost>0 && <label className="discovery-task"><input required type="checkbox" name="confirm" value="yes"/>Spend {run.cost} credits to start this assessment. Resuming is free.</label>}
          <Submit>{general?"Start brain challenges":run.cost?"Start for "+run.cost+" credits":"Start assessment"}</Submit>
        </form> : <p>There are no fresh reviewed items for this check yet. Your earlier results are saved. Try another dream or return to your existing report.</p>}
        <div className="discovery-actions">
          {general && examLink && <Link href={examLink+"&view=checkin"}>Skip to my exam</Link>}
          {!general && <Link href={checkHref(GENERAL)}>Brain & study skills</Link>}
          <Link href={base}>Back to dashboard</Link>
        </div>
      </section>;
    }
    return <>
      <section className="discovery-card discovery-intro">
        <div className="discovery-eva"><EVA compact state="curious"/><strong>{active?"Paused":latest?"Latest report":"Ready to start"}</strong></div>
        <h2>{active?"Continue where you left off":latest?resultOf(latest)?.correct+" of "+resultOf(latest)?.total+" correct":"Let’s discover your strengths"}</h2>
        <p>{active?((active.answers as number[]|null)?.length??0)+" answers saved":latest?formatDate(latest.submittedAt)+" · "+(latest.kind==="PAPER_REVIEW"?"Paper review":activities[kindOf(latest)]):"Ask EVA to build a plan from your study routine, brain challenges and exam results."}</p>
        <div className="discovery-actions">
          {active && <Link className="tp-btn" href={start}>Resume assessment</Link>}
          {latest && <Link className={active?"":"tp-btn"} href={base+"&report="+latest.id}>View My Assessment Report</Link>}
          {!active && !latest && ready && <Link className="tp-btn" href={start}>Take My Assessment</Link>}
          {plan && <Link href={base+"&report="+latest.id+"#plan"}>{plan.done.length} of {plan.steps.length} tasks · {plan.review<=today?"Review plan":"My plan"}</Link>}
        </div>
      </section>
      <section className="discovery-card">
        <div className="discovery-row"><h2>Recommended next</h2><strong>{active?"In progress":expired?"Update date":ready?"Today":dateText(next.day)}</strong></div>
        <p>{active?"Finish your saved questions to see your report.":expired?"Choose a new target date to continue this exam.":next.title+" · "+next.reason}</p>
        <div className="discovery-actions">
          {expired && !active && <Link href={"/app/dream-book?edit="+encodeURIComponent(scope)}>Edit target date</Link>}
          {ready && latest && <Link className="tp-btn" href={start}>Take My Assessment</Link>}
          {latest && !general && !latest.reviewedAt && resultOf(latest)?.focus && <Link href={base+"&report="+latest.id}>Review mistakes</Link>}
          {general && examLink && <Link href={examLink}>Open exam assessment</Link>}
          {!general && <Link href={base+"&view=checkin"}>Exam check-in</Link>}
          <Link href={general?personal:base+"&view=personal"}>{profileDue?"Review personal answers":"Personal answers"}</Link>
        </div>
      </section>
      <section className="discovery-card">
        <h2>Assessment history</h2>
        {completed.length===0 && <p>Your completed reports will appear here.</p>}
        {completed.map(row=><Link key={row.id} className="discovery-row discovery-history" href={base+"&report="+row.id}>
          <span><b>{row.kind==="PAPER_REVIEW"?"Paper review":activities[kindOf(row)]}</b><br/>{formatDate(row.submittedAt)}</span>
          <strong>{resultOf(row)?.correct}/{resultOf(row)?.total} →</strong></Link>)}
      </section>
    </>;
  }
  return <main className="discovery">
    <div className="discovery-row"><Link href="/app">← My World</Link>{(view||selected) && <Link href={base}>My Assessment</Link>}</div>
    <header><h1>{view||selected?title:"My Assessment"}</h1>
      {!view && !selected && <nav aria-label="Assessment profiles">
        <Link href={checkHref(GENERAL)} aria-current={general?"page":undefined}>Brain & study skills</Link>
        {book.dreams.map(d=><Link key={d.code} href={checkHref(d.code)} aria-current={scope===d.code?"page":undefined}>{d.exam.shortName||d.exam.name}</Link>)}
        {!book.dreams.length && <Link href="/app/dream-book">Choose an exam</Link>}
      </nav>}
      {dream && !view && <Link className="discovery-date" href={"/app/dream-book?edit="+encodeURIComponent(scope)}>{dream.date?"Target · "+dateText(dream.date):"Set target date"} ↗</Link>}
    </header>
    {params.notice && notices[params.notice] && <p role="alert" className="tp-note">{notices[params.notice]} {params.notice==="credits" && <Link href="/app/subscriptions">AI Wallet</Link>}</p>}
    {await content()}
  </main>;
}
