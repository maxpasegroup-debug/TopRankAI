import { singlePaperChoice } from "@/shared/paper-choices";
import { checkoutOptions } from "@/server/platform/checkout-options";
import { AssessmentUpgrade } from "@/components/platform/app/TrainingWallet";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/server/db";
import { requireAuth } from "@/server/auth/session";
import { assertStudent } from "@/server/student/service";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { GENERAL, checkHref, itemsOf, resultOf } from "@/server/platform/learning-check";
import { beginDiscovery, chooseAssessmentPaper, updatePreferences } from "@/server/actions/discovery";
import { discoveryFor, kindOf, missingAssessmentPaper, prepare } from "@/server/platform/discovery";
import { activities, checkIn, interview, plusDays, runOf } from "@/shared/discovery";
import { answerIndex, covers, levels, tiers, unanswered } from "@/shared/assessment-levels";
import { formatDate } from "@/server/platform/utils";
import { EVA } from "@/components/eva/eva-companion";
import { Preparing, DreamPicker, Interview, Prompt, Submit } from "./Conversation";
import { Report } from "./Report";
import "./discovery.css";

export const metadata={title:"My Assessment"};
const notices:Record<string,string>={
  conflict:"This paper overlaps another exam. Adjust your schedule in Dream Book, then choose the paper again.",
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
  const eligible=next.day<=today && (!dream?.date || dream.date>=today);
  const expired=dream?.date && (dream.date<today || next.day>dream.date) && !active;
  const title=general?"Brain & study skills":dream!.exam.shortName||dream!.exam.name;
  const generalLink=checkHref(GENERAL)+"&view=brain"+(exam?"&from="+encodeURIComponent(exam.code):"");
  const personal=unanswered(tier,true,profile);
  const individual=unanswered(tier,false,profile.exams[scope]);
  const start=active?base+"&view=run":base+"&view=guided";
  const nextTitle=tier==="free" && next.activity==="monthly"?"Basic retake":next.title;
  const latest=completed.find(row=>row.kind!=="PAPER_REVIEW" && !runOf(row)?.sample);
  const brain=state.brain[0];
  const brainLink=checkHref(GENERAL)+"&report="+brain?.id+(exam?"&from="+encodeURIComponent(exam.code):"");
  const setup=personal.length>0 || (!general && individual.length>0);
  const needsBrain=!general && !!brainDate && brainDate<=today;
  const missingPaper=missingAssessmentPaper(dream);
  const editDream="/app/dream-book?edit="+encodeURIComponent(scope);
  const access=tier==="free" ? "Basic is free. You don’t need to upgrade." : level.title+" is included in your "+level.plan+" plan.";

  async function questionStep() {
    if (missingPaper && dream) {
      const choice=scope==="AISSEE"?"class":singlePaperChoice(scope)?"subject":"papers";
      return <div className="assessment-alert">
        <div role="alert"><strong>Choose your {choice} to continue</strong>
          <p>{access} EVA needs your {choice} to select the right questions.</p>
        </div>
        {singlePaperChoice(scope) && dream.target && !dream.target.parts.length && dream.exam.parts.length>0 && params.notice!=="conflict" ?
          <form action={chooseAssessmentPaper}>
            <input type="hidden" name="scope" value={scope}/>
            <label htmlFor="assessment-paper">Exam {choice} for assessments and daily practice</label>
            <select id="assessment-paper" name="paper" required defaultValue="">
              <option value="" disabled>Select your {choice}</option>
              {dream.exam.parts.map(p=><option key={p.code} value={p.code}>{p.name}</option>)}
            </select>
            <Submit>Save and continue</Submit>
          </form> :
          <Link className="tp-btn" href={editDream}>Update {choice} in Dream Book</Link>}
      </div>;
    }
    const {run,requested,pending,availability}=await prepare(prisma,state);
    const full=run.target===requested;
    const guide=dream?.exam.guideOnly && !full;
    const limited=availability==="limited";
    const retry=availability==="retry";
    return <form action={beginDiscovery}>
      <input type="hidden" name="scope" value={scope}/>
      <input type="hidden" name="activity" value={run.activity}/>
      <input type="hidden" name="cost" value={run.cost}/>
      {general && exam && <input type="hidden" name="from" value={exam.code}/>}
      {general ? <p>{tier==="free"?"Try three memory and attention tasks alongside five reasoning and number questions.":"Try five brain challenges and three timed problems. Keep the first row in mind for later."}
        {exam && " You’ll get a separate report for these exercises before moving on to "+(exam.exam.shortName||exam.exam.name)+" questions."}</p>
        : full ? <p>All {requested} questions are ready. Each answer is saved so you can pause and come back.</p>
        : guide ? <p>The full assessment is unavailable for this exam. Choose another exam in My Assessment to take a full test.</p>
        : pending ? <><Preparing/><progress aria-label="Questions reviewed" value={run.target} max={requested}/><strong>{run.target} of {requested} questions approved</strong></>
        : limited || retry ? <div className="assessment-alert" role="alert">
          <strong>{run.target} of {requested} questions ready</strong>
          <p>{access} Your assessment hasn’t started.</p>
          <p>{limited ? "We’ve reached today’s preparation limit for this set. Try again on "+dateText(plusDays(today,1))+"." : "EVA still needs to check the remaining questions. Try again now."}</p>
        </div>
        : <p>Ask EVA to prepare and check {requested} questions for {title}. This can take a few minutes. You can come back here to start when they’re ready.</p>}
      {tier==="pro" && !general && full && <p>Aim for {run.seconds} seconds per question. The last five have a shorter time target.</p>}
      {!pending && !full && run.target>0 && <p>Try {run.target} reviewed questions now as a short practice round. It won’t start your retake period.</p>}
      {!pending && <div className="discovery-actions">
        {!limited && !guide && <Submit>{general?"Start brain exercises":full?"Start assessment":retry?"Try again":"Prepare questions"}</Submit>}
        {!full && run.target>0 && <button type="submit" name="sample" value="yes">Try {run.target} now</button>}
      </div>}
      {full && tier==="free" && !general && <p className="assessment-note">You can retake Basic {level.days} days after completing this assessment.</p>}
    </form>;
  }
  async function upgradeOptions(){
    if(tier==="pro") return null;
    const checkout=await checkoutOptions(user.id);
    return <div className="assessment-upgrades">
      {tier==="free" && <div><span>Standard · Hybrid every {levels.standard.days} days</span><AssessmentUpgrade {...checkout} current="" offer="STANDARD_MONTHLY"/></div>}
      <div><span>Pro · Elite Hybrid every {levels.pro.days} days</span><AssessmentUpgrade {...checkout} current={tier==="standard"?"STANDARD_MONTHLY":""} offer="PRO_MONTHLY"/></div>
    </div>;
  }
  const history=[...completed,...(general?[]:state.brain)].sort((a,b)=>+b.submittedAt!- +a.submittedAt!);
  const picker=book.dreams.length>0 && <DreamPicker current={exam?.code??""} editing={editing}
    options={book.dreams.map(d=>({code:d.code,name:d.exam.shortName||d.exam.name}))}/>;
  async function content(){
    if(selected) return <Report row={selected} state={state} examName={exam?.exam.shortName||exam?.exam.name} examLink={examLink && examLink+"&view=guided"}/>;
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
    if(view && eligible && !params.notice){
      {
        const shared=personal.length>0;
        if(shared || (!general && individual.length)) return <Interview scope={shared?GENERAL:scope} voice={tier==="pro"}
          fields={shared?personal:individual} key={shared?"personal":scope}
          values={(shared?profile:profile.exams[scope])?.answers??{}}
          done={shared?base+"&view=followup":brainDate && brainDate<=today?generalLink:base+"&view=prepare"} back={home}/>;
        if(!general && brainDate && brainDate<=today) redirect(generalLink);
      }
      return <section className="discovery-card discovery-intro">
        <div className="discovery-eva"><EVA compact state="curious"/>EVA · {general?title:level.title+" assessment"}</div>
        <h2>{general?"Eight quick exercises":title+" · "+nextTitle}</h2>
        {await questionStep()}
        <div className="discovery-actions"><Link href={home}>Back to My Assessment</Link></div>
        {!missingPaper && !general && !dream?.exam.guideOnly && await upgradeOptions()}
      </section>;
    }
    if(general && examLink && !params.notice && !active) redirect(examLink);
    const checkout = tier === "pro" ? null : await checkoutOptions(user.id);
    return <>
      <header className="assessment-head"><h1>My Assessment</h1>{picker}</header>
      <section className="discovery-card discovery-intro" id="my-next">
        <div className="discovery-eva"><EVA compact state="curious"/>{level.title} · {tier==="free"?"Free":"Included in "+level.plan}</div>
        <h2>{exam && !general ? title+" · "+(active?"Assessment in progress":nextTitle) : "My next assessment"}</h2>
        {active ? <><p>Your answers are saved.</p><Link className="tp-btn" href={start}>Resume assessment</Link></>
          : !exam ? <><p>Choose your exam in Dream Book to get started.</p><Link className="tp-btn" href="/app/dream-book">Choose a dream</Link></>
          : !eligible ? <>
            {next.day>today && <p><strong>{tier==="free"?"Basic retake":"Next check"} opens {dateText(next.day)}.</strong> {tier==="free"?"Basic is available every "+level.days+" days after a full assessment.":next.reason}</p>}
            {expired && <><p>{dream!.date!<today?"Your exam date has passed.":"Your target date comes before your next assessment."} Update it if you’re still preparing for this exam.</p>
              <Link className="tp-btn" href={"/app/dream-book?edit="+encodeURIComponent(scope)}>Update target date</Link></>}
            {needsBrain && <Link className="discovery-link" href={generalLink}>Review brain skills</Link>}
            {checkout && <a className="tp-btn" href="#assessment-levels">{tier==="free"?"Upgrade to Standard or Pro for more assessments":"Upgrade to Pro for Elite Hybrid"}</a>}
          </>
          : <>
            {setup || needsBrain ? <>
              <p>{setup?"Answer a few questions about your study habits. ":""}{needsBrain?"Complete eight brain exercises, then continue to the "+title+" questions. The exercises have their own report.":"Next, prepare your "+title+" questions."}</p>
              <Link className="tp-btn" href={start}>{setup?"Set up assessment":"Continue to brain exercises"}</Link>
            </> : await questionStep()}
          </>}
      </section>
      <section className="discovery-card">
        <h2>My Assessment Report</h2>
        {!general && (latest?<div className="discovery-row"><span>{title} · {formatDate(latest.submittedAt)} · {resultOf(latest)?.correct} of {resultOf(latest)?.total} correct</span>
          <Link className="discovery-link" href={base+"&report="+latest.id}>View exam report</Link></div>:
          <p>{dream?.exam.guideOnly?"Full exam reports are unavailable for this exam.":"Finish the full "+title+" assessment to see your strengths and what to practise first."}</p>)}
        {brain && <div className="discovery-row"><span>Brain &amp; study skills · {formatDate(brain.submittedAt)} · {resultOf(brain)?.correct} of {resultOf(brain)?.total} correct</span>
          <Link className="discovery-link" href={brainLink}>View brain report</Link></div>}
        {general && !brain && <p>Your brain exercise results will appear here.</p>}
      </section>
      <div className="assessment-levels" id="assessment-levels">
        {tiers.map(key=>{
          const spec=levels[key],current=tier===key,locked=!covers(tier,key);
          return <section className="discovery-card" key={key} data-tier={key} data-current={current}>
            <div className="level-top"><b>{spec.plan}</b><span>{current?"Your level":locked?"Upgrade":"Included"}</span></div>
            <h2>{spec.title}</h2><p>{spec.aim}</p>
            <div className="level-details"><b>{spec.questions} exam questions · {spec.dimensions} dimensions</b><span>{spec.minutes}</span><span>Full retake every {spec.days} days</span></div>
            {locked && checkout ? <AssessmentUpgrade {...checkout} current={tier==="standard"?"STANDARD_MONTHLY":""} offer={key==="pro"?"PRO_MONTHLY":"STANDARD_MONTHLY"} />:
              !current?<span className="level-included">Part of {level.title}</span>:
              <a className="tp-btn" href="#my-next">{active?"Resume above":"My next assessment"}</a>}
          </section>;
        })}
      </div>
      <section className="discovery-card">
        <h2>Assessment History</h2>
        {!history.length && <p>Completed assessments will appear here.</p>}
        {history.map(row=><Link className="discovery-row discovery-history" key={row.id} href={checkHref(row.scope)+"&report="+row.id+(row.scope===GENERAL && exam?"&from="+encodeURIComponent(exam.code):"")}>
          <span>{formatDate(row.submittedAt)} · {row.kind==="PAPER_REVIEW"?"Paper review":runOf(row)?.sample?"Short practice":activities[kindOf(row)]}</span>
          <strong>{resultOf(row)?.correct} / {resultOf(row)?.total} ↗</strong>
        </Link>)}
      </section>
    </>;
  }
  return <main className="discovery" data-dashboard={!view && !selected}>
    {params.notice && notices[params.notice] && <p role="alert" className="tp-note">{notices[params.notice]} {params.notice==="credits" && <Link href="/app/subscriptions">AI Wallet</Link>}{params.notice==="conflict" && <Link href={editDream}>Change schedule</Link>}</p>}
    {selected && <div className="discovery-actions"><Link href={home}>Back to My Assessment</Link></div>}
    {await content()}
  </main>;
}
