import { checkoutOptions } from "@/server/platform/checkout-options";
import { AssessmentUpgrade } from "@/components/platform/app/TrainingWallet";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/server/db";
import { requireAuth } from "@/server/auth/session";
import { assertStudent } from "@/server/student/service";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { GENERAL, checkHref, itemsOf, resultOf } from "@/server/platform/learning-check";
import { beginDiscovery, updatePreferences } from "@/server/actions/discovery";
import { discoveryFor, kindOf, prepare } from "@/server/platform/discovery";
import { activities, checkIn, interview, runOf } from "@/shared/discovery";
import { answerIndex, covers, levels, tiers, unanswered } from "@/shared/assessment-levels";
import { formatDate } from "@/server/platform/utils";
import { EVA } from "@/components/eva/eva-companion";
import { Preparing, DreamPicker, Interview, Prompt, Submit } from "./Conversation";
import { Report } from "./Report";
import "./discovery.css";

export const metadata={title:"My Assessment"};
const notices:Record<string,string>={
  unavailable:"EVA couldn’t prepare an AI interpretation. No credits were spent.",
  changed:"Your assessment options changed. Review them before continuing.",
  credits:"You need more credits for this optional report. No credits were spent.",
  bank:"Fresh reviewed questions are unavailable for this check. Your previous results are safe.",
};
type Params={dream?:string;notice?:string;view?:string;report?:string;from?:string};
const dateText=(day:string)=>formatDate(new Date(day+"T12:00Z"));
export default async function AssessmentPage({searchParams}:{searchParams:Promise<Params>}) {
  const user=await requireAuth();
  assertStudent(user);
  const [params,book]=await Promise.all([searchParams,getDreamBook(user.id)]);
  const scope=params.dream||book.active?.code||GENERAL;
  if(scope!==GENERAL && !book.dreams.some(d=>d.code===scope)) redirect("/app/dream-book");
  const state=await discoveryFor(user.id,book,scope);
  const {dream,active,completed,next,today,profile,tier,brainDate}=state;
  const general=scope===GENERAL;
  const selected=completed.find(row=>row.id===params.report);
  const exam=dream??book.dreams.find(d=>d.code===(params.from??runOf(selected??active)?.returnDream))??book.active;
  const base=checkHref(scope);
  const examLink=exam?checkHref(exam.code):undefined;
  const home=examLink??base;
  const view=params.view;
  const editing=view==="preferences";
  const level=levels[tier];
  const ready=next.day<=today && (!dream?.date || dream.date>=today);
  const expired=dream?.date && (dream.date<today || next.day>dream.date) && !active;
  const title=general?"Brain & study skills":dream!.exam.shortName||dream!.exam.name;
  const generalLink=checkHref(GENERAL)+"&view=brain"+(exam?"&from="+encodeURIComponent(exam.code):"");
  const personal=unanswered(tier,true,profile);
  const individual=unanswered(tier,false,profile.exams[scope]);
  const start=active?base+"&view=run":base+"&view=guided";
  const latest=completed[0];
  const history=[...completed,...(general?[]:state.brain)].sort((a,b)=>+b.submittedAt!- +a.submittedAt!);
  const picker=book.dreams.length>0 && <DreamPicker current={exam?.code??""} editing={editing}
    options={book.dreams.map(d=>({code:d.code,name:d.exam.shortName||d.exam.name}))}/>;
  async function content(){
    if(selected) return <Report row={selected} state={state} examLink={examLink && examLink+"&view=guided"}/>;
    if(editing) return <section className="discovery-card">
      <h1>Personalize EVA</h1><p>Edit only what has changed. EVA uses these preferences with your assessment results.</p>
      {picker}
      <form action={updatePreferences}>
        <input type="hidden" name="scope" value={scope}/>
        <div className="preference-fields">
          {[...interview,...(general?[]:checkIn)].map(([field,label,...options])=>{
            const answer=profile.answers[field]??profile.exams[scope]?.answers[field]??"";
            return <label key={field}>{label}
              <select name={field} defaultValue={answer}>
                {!answer && <option value="">Not answered yet</option>}
                {answer && !options.some(o=>o===answer) && <option>{answer}</option>}
                {options.map(o=><option key={o}>{o}</option>)}
              </select></label>;
          })}
        </div>
        <div className="discovery-actions"><Submit>Save preferences</Submit><Link href="/app/profile">Cancel</Link></div>
      </form>
    </section>;
    if(view && active && !params.notice) {
      const items=itemsOf(active),index=answerIndex((active.answers??[]) as number[]),question=items[index],run=runOf(active);
      const count=run?.target??items.length;
      const pace=run && run.tier!=="free" && (general?index>=4 && index<=6:run.tier==="pro" || index>=count-5)
        ? Math.round(run.seconds*(run.tier==="pro" && index>=count-5 ? .8 : 1)):undefined;
      if(question) return <Prompt id={active.id} scope={scope} index={index} key={active.id+"-"+index} count={count}
        stem={question.stem} options={question.options} preview={question.preview} subject={question.subject} pace={pace}/>;
    }
    if(view && ready && !params.notice){
      {
        const shared=personal.length>0;
        if(shared || (!general && individual.length)) return <Interview scope={shared?GENERAL:scope} voice={tier==="pro"}
          fields={shared?personal:individual} key={shared?"personal":scope}
          values={(shared?profile:profile.exams[scope])?.answers??{}}
          done={shared?base+"&view=followup":brainDate && brainDate<=today?generalLink:base+"&view=prepare"} back={home}/>;
        if(!general && brainDate && brainDate<=today) redirect(generalLink);
      }
      const {run,requested,pending}=await prepare(prisma,state);
      const refill=!general && !dream?.exam.guideOnly && run.target<requested;
      const short=!general && run.target<level.questions && ["initial","additional","monthly","advanced","final"].includes(run.activity);
      return <section className="discovery-card discovery-intro">
        <div className="discovery-eva"><EVA compact state="curious"/>EVA · {title}</div>
        <h2>{pending?"EVA is checking new questions":!run.target?"Prepare your diagnostic":general?"Let’s try a few quick challenges":short?"Short academic sample":next.title}</h2>
        {(run.target || refill) ? <form action={beginDiscovery}>
          {pending && <Preparing/>}
          <p>{general?(tier==="free"?"Try three memory and attention tasks alongside five reasoning and number questions.":"Try five brain challenges and three timed problems. Keep the first row in mind for later."):
            next.reason+" I’ll save each answer so you can pause and come back."}</p>
          <p>{refill?run.target+" of "+requested+" ready":run.target} {general?"activities":"questions"} · {tier==="free"?"Free":"Included in "+level.plan}</p>
          {tier==="pro" && !general && <p>Work in short sessions. Aim for {run.seconds} seconds per question. The last five use a shorter time target to practise decisions under pressure.</p>}
          {short && <p>There are fewer than {level.questions} fresh reviewed questions. This sample gives an early indication of where to practise.</p>}
          {general && exam && <input type="hidden" name="from" value={exam.code}/>}
          <input type="hidden" name="scope" value={scope}/><input type="hidden" name="activity" value={run.activity}/><input type="hidden" name="cost" value={run.cost}/>
          {!pending && (!refill || view!=="waiting") && <Submit>{general?"Start brain challenges":refill?"Prepare full assessment":"Start diagnostic"}</Submit>}
          {refill && !pending && view==="waiting" && !!run.target && <button type="submit" name="sample" value="yes">Use {run.target} reviewed questions now</button>}
          {refill && !pending && view==="waiting" && <p>The full set isn’t available yet. You can check again tomorrow.</p>}
        </form> : <p>There are no fresh reviewed items for this check yet. Your earlier results are saved.</p>}
        <div className="discovery-actions"><Link href={home}>Back to My Assessment</Link></div>
      </section>;
    }
    if(general && examLink && !params.notice && !active) redirect(examLink);
    const checkout = tier === "pro" ? null : await checkoutOptions(user.id);
    return <>
      <header className="assessment-head"><div><h1>My Assessment</h1>
        <p>Discover your strengths. Understand your preparation. Unlock your potential.</p></div>{picker}
      </header>
      <div className="assessment-levels">
        {tiers.map(key=>{
          const spec=levels[key],current=tier===key,locked=!covers(tier,key);
          return <section className="discovery-card" key={key} data-tier={key} data-current={current}>
            <div className="level-top"><b>{spec.plan}</b><span>{current?"Your level":locked?"Upgrade":"Included"}</span></div>
            <h2>{spec.title}</h2><p>{spec.aim}</p>
            <div className="level-details"><b>{spec.dimensions} dimensions</b><span>{spec.minutes}</span><span>Every {spec.days} days</span></div>
            {locked && checkout ? <AssessmentUpgrade {...checkout} current={tier==="standard"?"STANDARD_MONTHLY":""} offer={key==="pro"?"PRO_MONTHLY":"STANDARD_MONTHLY"} />:
              !current?<span className="level-included">Part of {level.title}</span>:
              !exam && !active?<Link className="tp-btn" href="/app/dream-book">Choose a dream</Link>:
              expired?<Link className="tp-btn" href={"/app/dream-book?edit="+encodeURIComponent(scope)}>Update target date</Link>:
              active || ready?<Link className="tp-btn" href={start}>{active?"Resume assessment":"Start assessment"}</Link>:
              <a className="tp-btn" href="#my-next">See next check</a>}
          </section>;
        })}
      </div>
      <section className="discovery-card discovery-intro">
        <h2>My Assessment Report</h2>
        {latest?<div className="discovery-row"><span>{formatDate(latest.submittedAt)} · {resultOf(latest)?.correct} of {resultOf(latest)?.total} correct</span>
          <Link className="discovery-link" href={base+"&report="+latest.id}>View report</Link></div>:
          <p>Your strengths and first training recommendation will appear here after your diagnostic.</p>}
      </section>
      <section className="discovery-card" id="my-next">
        <h2>My Next Assessment</h2>
        <p>{!exam?"Choose a dream to get started.":expired?"Update your exam date in Dream Book.":active?"Paused · Your answers are saved.":next.title+" · "+(ready?"Ready now":dateText(next.day))}</p>
        {!general && brainDate && brainDate<=today && !ready && !active && <Link className="discovery-link" href={generalLink}>Brain performance review</Link>}
      </section>
      <section className="discovery-card">
        <h2>Assessment History</h2>
        {!history.length && <p>Completed assessments will appear here.</p>}
        {history.map(row=><Link className="discovery-row discovery-history" key={row.id} href={checkHref(row.scope)+"&report="+row.id}>
          <span>{formatDate(row.submittedAt)} · {row.kind==="PAPER_REVIEW"?"Paper review":activities[kindOf(row)]}</span>
          <strong>{resultOf(row)?.correct} / {resultOf(row)?.total} ↗</strong>
        </Link>)}
      </section>
    </>;
  }
  return <main className="discovery" data-dashboard={!view && !selected}>
    {params.notice && notices[params.notice] && <p role="alert" className="tp-note">{notices[params.notice]} {params.notice==="credits" && <Link href="/app/subscriptions">AI Wallet</Link>}</p>}
    {selected && <div className="discovery-actions"><Link href={home}>Back to My Assessment</Link></div>}
    {await content()}
  </main>;
}
