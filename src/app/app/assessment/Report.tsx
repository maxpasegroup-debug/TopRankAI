import Link from "next/link";
import { CoachingLine } from "@/components/platform/app/CoachingLine";
import { EVA } from "@/components/eva/eva-companion";
import type { LearningCheck } from "@/generated/prisma/client";
import { finishCorrection } from "@/server/actions/learning-check";
import { interpretReport, saveMission } from "@/server/actions/discovery";
import { activities, creditQuote, reasons, runOf } from "@/shared/discovery";
import { kindOf, type Discovery } from "@/server/platform/discovery";
import { analyse, evidence } from "@/server/platform/discovery-report";
import { checkHref, GENERAL, itemsOf, resultOf } from "@/server/platform/learning-check";
import { formatDate } from "@/server/platform/utils";
import { levels,covers } from "@/shared/assessment-levels";
import { ProfileSummary } from "./ProfileSummary";
import { Submit } from "./Conversation";

const factorLabels={knowledge:"Academic sample",accuracy:"Comparable accuracy",retention:"Retention",speed:"Time management",mocks:"Full paper marks",revision:"After correction",consistency:"Practice days"};
export function Report({state,row,examLink,examName}:{state:Discovery;row:LearningCheck;examLink?:string;examName?:string}) {
  const {scope,completed,tier,profile,rules,papers,config,today}=state;
  const general=scope===GENERAL;
  const run=runOf(row);
  const result=resultOf(row);
  if(!result) return null;
  const items=itemsOf(row), answers=(row.answers??[]) as number[];
  const detail=run && items.length ? analyse(items,answers,run) : null;
  const reportTier=run?.tier && covers(tier,run.tier)?run.tier:tier;
  const basic=reportTier==="free";
  const plan=run?.plan;
  const action=reportTier==="pro"?"Activate My Elite Training Programme":"Generate My TopRank Plan";
  const latest=completed[0].id===row.id;
  const stats=evidence(state);
  const answersGiven={...profile.answers,...profile.exams[scope]?.answers};
  const label=kindOf(row);
  const tip=general ? "This report covers your brain exercises. Your exam questions have a separate score and report."
    : result.focus?"Start with "+result.focus+". Review the reasoning first, then try a fresh question on the same idea.":
    "You answered this sample correctly. Check whether the same approach works under exam timing.";
  const strong=result.topics.find(t=>t.correct===t.total && t.total>0);
  const mode=tier==="pro"?"intensive":"strategy";
  const cost=creditQuote(rules,tier,mode);
  const selectedModel=tier==="pro"?rules.proModel:rules.standardModel;
  const context=<><input type="hidden" name="scope" value={scope}/><input type="hidden" name="id" value={row.id}/></>;
  const negative=Number(config?.negativeMarks??0);
  const quoted=detail && (result.total-detail.skipped-result.correct)*Math.abs(negative);
  const mistakes=items.filter((q,i)=>answers[i]!==q.key);
  const previous=completed.slice(completed.indexOf(row)+1).find(c=>itemsOf(c).length && itemsOf(c)[0].difficulty===items[0]?.difficulty && kindOf(c)===label);
  return <>
    <section className="discovery-card discovery-intro">
      <div className="discovery-eva"><EVA compact state="encouraging"/><strong>EVA {levels[run?.tier??reportTier].title} Assessment</strong></div>
      <p>{formatDate(row.submittedAt)} · {row.kind==="PAPER_REVIEW"?"Paper review":run?.sample?"Short practice":activities[label]} · {result.total} questions</p>
      <h2>{result.correct} of {result.total} correct</h2>
      {!!strong && <p>You got {strong.correct} out of {strong.total} right in {strong.name}.</p>}
      <p>{latest?<CoachingLine state={state} fallback={tip}/>:tip}</p>
      {general && examLink && <Link className="tp-btn" href={examLink}>Continue to {examName||"my exam"} assessment</Link>}
      {general && !examLink && <Link className="tp-btn" href="/app/dream-book">Choose my exam</Link>}
      {!general && latest && !basic && <a className="tp-btn" href="#plan">{plan?"Open my plan":action}</a>}
    </section>
    {!general && latest && <ProfileSummary state={state} row={row} tier={reportTier}/>}
    <section className="discovery-card">
      <h2>Observed performance</h2>
      {detail && <div className="discovery-metrics">
        <div><strong>{detail.accuracy===null?"—":detail.accuracy+"%"}</strong>Attempted accuracy</div>
        <div><strong>{result.total-result.correct}</strong>To review</div>
        <div><strong>{detail.seconds===null?"—":detail.seconds+"s"}</strong>Average response</div>
      </div>}
      {items.length>0 && run?.times.length ? <p>Time reflects visible answering time on this device.</p>:null}
      {!general && run && run.anchors.length>0 && (() => {
        const baseline=completed.find(r=>r.kind==="BASELINE");
        if(!baseline || baseline.id===row.id || !run.anchors.every(id=>itemsOf(baseline).some(q=>q.id===id))) return null;
        const count=(check:LearningCheck)=>itemsOf(check).filter((q,i)=>run.anchors.includes(q.id) && (check.answers as number[])[i]===q.key).length;
        return <p>On {run.anchors.length} shared questions you got {count(baseline)} right at baseline and {count(row)} on this check.</p>;
      })()}
      {general && previous && <p>Previous round at this level · {resultOf(previous)?.correct} of {resultOf(previous)?.total} correct on {formatDate(previous.submittedAt)}.</p>}
      {!general && result.subjects.map(s=><div className="discovery-row" key={s.name}><strong>{s.name}</strong><span>{s.correct} / {s.total}</span></div>)}
      {general && items.map((q,i)=><div className="discovery-row" key={q.id}>
        <span>{q.topic} · {q.difficulty??"Foundation"}</span>
        <span>{answers[i]===q.key?"Correct":answers[i]<0?"Skipped":"Missed"}{run?.times[i]?" · "+run.times[i]+"s":""}</span>
      </div>)}
      {!general && !basic && detail && <>
        <p>{detail.slow} slower correct · {detail.fast} quick misses · {run?.seconds}s pace per question</p>
        {!!negative && <p>At this exam’s configured penalty, these misses would cost {Number(quoted?.toFixed(2))} marks.</p>}
        <details><summary>Chapters, concepts and difficulty</summary>
          {[...detail.chapters,...detail.difficulty].map((m,i)=><div key={i} className="discovery-row"><span>{m.label}</span><span>{m.correct}/{m.total}</span></div>)}
          {result.topics.map(m=><div key={m.name} className="discovery-row"><span>Topic · {m.name}</span><span>{m.correct}/{m.total}</span></div>)}
        </details>
      </>}
      {result.comparison && <p>{result.comparison.name} · {result.comparison.previousCorrect}/{result.comparison.previousTotal} before review, {result.comparison.correct}/{result.comparison.total} on fresh questions.</p>}
      {result.sourcePaper && <Link className="discovery-link" href={"/app/daily/"+result.sourcePaper+"/result#review"}>Open the paper review</Link>}
      {!!items.length && <details><summary>Review answers and explanations</summary>
        {items.map((q,i)=><div key={q.id} className="discovery-review"><strong>{i+1}. {q.stem}</strong>
          <p>Your answer · {q.options[answers[i]]??"Skipped"} {run?.times[i]?" · "+run.times[i]+"s":""}</p>
          <p>Correct answer · {q.options[q.key]}</p><p>{q.explanation}</p></div>)}
      </details>}
      {latest && !general && !basic && mistakes.length>0 && !row.reviewedAt && <form action={finishCorrection}>
        {context}<p>Review the missed steps, then schedule a check with fresh questions.</p>
        <Submit>I reviewed my mistakes</Submit></form>}
      {row.reviewedAt && <p>Review marked complete by you on {formatDate(row.reviewedAt)}.</p>}
    </section>
    {!latest && !basic && run?.snapshot && <details className="discovery-card"><summary>Preparation evidence at submission</summary>
      <h2>{run.snapshot.index===null?"Assessment in progress":run.snapshot.index+" / 100"}</h2>
      {(Object.keys(factorLabels) as (keyof typeof factorLabels)[]).map(k=><div key={k} className="discovery-row">
        <span>{factorLabels[k]} · {run.snapshot!.weights[k]}%</span>
        <span>{run.snapshot!.values[k]===null?"Pending":run.snapshot!.values[k]+"%"} · Sample {run.snapshot!.counts[k]}</span>
      </div>)}
    </details>}
    {latest && !basic && !general && <section className="discovery-card">
      <h2>Preparation index</h2>
      <strong className="discovery-index">{stats.index===null?"Assessment in progress":stats.index+" / 100"}</strong>
      <p>Provisional measure for this exam. It needs a full diagnostic, timed papers, a retention check, a correction check and two weeks of practice history. It does not predict a rank.</p>
      <details><summary>Evidence and weights · {today}</summary>
        {(Object.keys(stats.values) as (keyof typeof stats.values)[]).map(key=><div className="discovery-row" key={key}>
          <span>{factorLabels[key]} · {rules.weights[key]}%</span>
          <span>{stats.values[key]===null?"Pending":stats.values[key]+"%"} · {stats.sampleCounts[key]} {key==="knowledge"?"items":key==="consistency"?"days":key==="retention"||key==="revision"?"checks":"papers"}</span>
        </div>)}
        <p>{stats.sampledSubjects} of {state.subjects.length} mapped subjects sampled in the latest full diagnostic. Knowledge combines the score and the share of mapped subjects covered.</p>
        <p>Only this exam’s academic checks and papers contribute. Brain exercises, personal answers, plans and credits have no weight.</p>
      </details>
      <p>{stats.days} active practice days in the last 14. {stats.punctual} of {papers.length} recent papers were submitted on the scheduled date.</p>
      {tier==="pro" && papers.length>0 && <p>Across these papers you skipped {papers.reduce((n,p)=>n+p.unansweredCount,0)} questions and lost {Math.abs(papers.reduce((n,p)=>n+Number(p.negativeMarks),0)).toFixed(2)} marks to penalties. Review whether to leave uncertain questions for a second pass.</p>}
      {papers.length>0 && <details><summary>Paper history</summary>{papers.map((p,i)=><div className="discovery-row" key={i}><span>{formatDate(p.submittedAt)}</span><span>{p.correctCount}/{p.correctCount+p.incorrectCount} attempted correctly · {Math.round(p.timeTakenSeconds/60)} min</span></div>)}</details>}
    </section>}
    {latest && !basic && !general && <section className="discovery-card" id="plan">
      <h2>EVA’s recommendation</h2>
      {Object.keys(answersGiven).length>0 && <details><summary>What you told EVA</summary><p>{Object.values(answersGiven).join(" · ")}</p><p>Independent revision and study outside TopRank are self-reported.</p></details>}
      <form action={saveMission}>
        {context}
        {!plan && !general && result.focus && <label>What got in the way?
          <select required name="reason"><option disabled value="">Choose a reason</option>{reasons.map(r=><option key={r}>{r}</option>)}</select></label>}
        {plan && <>
          <p>Created {formatDate(new Date(plan.created+"T12:00Z"))} · Review {formatDate(new Date(plan.review+"T12:00Z"))}</p>
          {run?.reason && <p>You mentioned “{run.reason}”.</p>}
          {plan.steps.map((step,i)=><label className="discovery-task" key={step}><input type="checkbox" name={"task"+i} defaultChecked={plan.done.includes(i)}/>{step}</label>)}
          <p>Tick the activities you completed. EVA checks improvement using your submitted work.</p>
        </>}
        <div className="discovery-actions"><Submit>{plan?"Save progress":action}</Submit>
          {plan && <button type="submit" name="intent" value="refresh">Rebuild plan</button>}</div>
      </form>
      {run?.strategy ? <div className="discovery-review"><strong>EVA AI interpretation</strong><p>{run.strategy.tip}</p></div> :
        run && !general && tier!=="free" && selectedModel!=="Rules only" && <details><summary>{activities[mode]} · {cost?cost+" credits":"Included"}</summary>
          <form action={interpretReport}>{context}
            <input type="hidden" name="cost" value={cost}/><input type="hidden" name="activity" value={mode}/>
            <label className="discovery-task"><input name="confirm" value="yes" type="checkbox" required/>
              Use my results for an AI interpretation{cost?" and spend "+cost+" credits when it’s ready":""}. This uses my performance and study preferences.</label>
            <Submit>Ask EVA for a strategy</Submit></form>
        </details>}
      <div className="discovery-actions">
        {tier!=="free" && <><Link href="/app/training">Training Arena</Link><Link href="/app/brain">Brain Studio</Link></>}
        <Link href={checkHref(scope)}>Assessment history</Link>
      </div>
    </section>}
    {!latest && run?.plan && <section className="discovery-card"><h2>Plan from this check</h2>{run.plan.steps.map(s=><p key={s}>{s}</p>)}</section>}
  </>;
}
