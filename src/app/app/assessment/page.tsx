import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/server/db";
import { requireAuth } from "@/server/auth/session";
import { assertStudent } from "@/server/student/service";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { GENERAL, checkHref, circumstances, studyPreferences, examCheckItems, itemsOf, nextCheckDate, resultOf } from "@/server/platform/learning-check";
import { startCheck, submitCheck, finishCorrection, saveStudyPreferences } from "@/server/actions/learning-check";
import { formatDate, formatDateTime, localDateKey } from "@/server/platform/utils";

export const metadata = { title: "My Assessment" };

export default async function AssessmentPage({searchParams}:{searchParams:Promise<{dream?:string; notice?:string}>}) {
  const user = await requireAuth();
  assertStudent(user);
  const [params, book] = await Promise.all([searchParams, getDreamBook(user.id)]);
  const scope = params.dream || GENERAL;
  const general = scope === GENERAL;
  const dream = book.dreams.find(d => d.code === scope);
  if (!general && !dream) redirect("/app/dream-book");
  const history = await prisma.learningCheck.findMany({where:{userId:user.id,scope}, orderBy:[{startedAt:"desc"},{id:"desc"}], take:20});
  const row = history[0];
  const result = resultOf(row);
  const items = row ? itemsOf(row) : [];
  const answers = (row?.answers ?? []) as number[];
  const due = row && nextCheckDate(row);
  const name = general ? "General ability" : dream!.exam.shortName || dream!.exam.name;
  const another = general && book.active ? checkHref(book.active.code) : "/app/dream-book";
  const afterTarget = !!dream?.date && localDateKey(new Date(Math.max(Date.now(), due?.getTime() ?? 0)), book.timezone) > dream.date;
  const canStart = !row || (due && +due <= Date.now());
  let enoughQuestions = true;
  if (dream && canStart && !afterTarget) {
    const used = await prisma.learningCheck.findMany({where:{userId:user.id,scope}, select:{items:true}});
    const pool = await examCheckItems(prisma,user.id,dream.exam.id,used.flatMap(itemsOf),result?.focus || result?.nextTopic || "",dream.level,result?.focusField);
    enoughQuestions = pool.length >= (result?.focus || result?.nextTopic ? 1 : 3);
  }
  const unavailable = afterTarget
    ? <p>Your target date comes before the next check. <Link href="/app/dream-book">Update your target date in Dream Book</Link> to continue this plan.</p>
    : <p>Fresh reviewed questions for this check aren’t available yet. <Link href="/app">See my other study activities</Link>.</p>;
  return <div className="learning-page">
    <header><Link href="/app">← My World</Link><p className="tp-eyebrow">My Assessment</p><h1>{name}</h1>
      <p>{general ? "Try four short activities in reasoning, attention, reading and numbers. EVA uses your answers to suggest where to begin." : "Find a starting point for this dream, review a missed idea, then try fresh questions on it."}</p>
    </header>
    {params.notice === "bank" && enoughQuestions && <p role="status" className="tp-note">There aren’t enough fresh, reviewed questions for this check yet. Your earlier work is saved. You can continue with your other study activities.</p>}
    {params.notice === "incomplete" && <p role="alert">Choose one answer for each question before submitting.</p>}
    {!row && <section className="world-card"><h2>{general ? "Your starting point" : "First diagnostic"}</h2><p>Work at your own pace. This check is free and separate from your introductory mock.</p>{enoughQuestions && !afterTarget ? <form action={startCheck}><input name="scope" type="hidden" value={scope}/><button className="tp-btn">Start assessment</button></form> : unavailable}</section>}
    {row && !row.submittedAt && <form action={submitCheck} className="learning-form">
      <input type="hidden" name="id" value={row.id}/>
      {items.map((q,i)=><fieldset key={q.id} className="world-card"><legend>{i+1}. {q.stem}</legend>
        {q.options.map((o,j)=><label key={j}><input type="radio" required name={"q"+i} value={j}/>{o}</label>)}</fieldset>)}
      {general && <label className="world-card">What shapes your study time? (optional)<select name="circumstances" defaultValue=""><option value="">Prefer to skip</option>{circumstances.map(x=><option key={x}>{x}</option>)}</select></label>}
      <button className="tp-btn">Save my assessment</button>
    </form>}
    {row?.submittedAt && result && <>
      <section className="world-card"><h2>Your results</h2><p><strong>{result.correct} of {result.total} correct</strong> · {formatDate(row.submittedAt)}</p>
        <ul>{result.subjects.map(s=><li key={s.name}>{s.name} · {s.correct}/{s.total}</li>)}</ul>
        {result.comparison && <p>On {result.comparison.name} you answered {result.comparison.previousCorrect}/{result.comparison.previousTotal} correctly before review and {result.comparison.correct}/{result.comparison.total} on fresh questions afterwards.</p>}
        {result.sourcePaper && <Link className="world-link" href={"/app/daily/"+result.sourcePaper+"/result#review"}>Open the original paper review →</Link>}
        {result.nextTopic && <p>You answered this set correctly. Your next mission returns to <strong>{result.nextTopic}</strong>, which you missed on an earlier check.</p>}
        {result.focus && <p>Focus next on <strong>{result.focus}</strong>.</p>}
        {items.map((q,i)=>answers[i]!==q.key && <details key={q.id}><summary>{q.stem}</summary><p>Your answer: {q.options[answers[i]]}</p><p><b>{q.options[q.key]}</b> · {q.explanation}</p></details>)}
      </section>
      <section className="world-card"><h2>Your next mission</h2>
        {general ? <><p>Take your dream’s diagnostic to build a subject-specific plan.</p><Link className="tp-btn" href={another}>{book.active ? "Open dream diagnostic" : "Choose a dream"}</Link></> :
          result.focus && !row.reviewedAt ? <form action={finishCorrection}><p>Open the explanations above. Explain the missed step in your own words, then schedule a fresh check.</p><input type="hidden" name="id" value={row.id}/><button className="tp-btn">I reviewed my mistakes</button></form> :
          afterTarget || !enoughQuestions ? unavailable : due && +due <= Date.now() ? <form action={startCheck}><input type="hidden" name="scope" value={scope}/><button className="tp-btn">Start fresh reassessment</button></form> :
          <p>Your next {result.focus || result.nextTopic ? (result.focus || result.nextTopic) + " check" : "assessment"} opens {due && formatDateTime(due)} IST.</p>}
      </section>
    </>}
    {general && result && <details className="world-card"><summary>My study preferences (optional)</summary>
      <form action={saveStudyPreferences} className="learning-form">{(Object.keys(studyPreferences) as (keyof typeof studyPreferences)[]).map(k=><label key={k}>{k==="circumstances" ? "What shapes your study time?" : k==="challenge" ? "What tends to get in the way?" : "How would you like to practise?"}
        <select name={k} defaultValue={result[k] ?? ""}><option value="">Prefer to skip</option>{studyPreferences[k].map(v=><option key={v}>{v}</option>)}</select></label>)}<button className="tp-btn">Save preferences</button></form></details>}
    {params.notice==="saved" && <p role="status">Your study preferences are saved.</p>}
    {history.some(h=>h.submittedAt) && <section className="world-card"><h2>Assessment history</h2>{history.filter(h=>h.submittedAt).map(h=><details key={h.id}><summary>{formatDate(h.submittedAt)} · {h.kind === "REASSESSMENT" ? "Fresh check" : h.kind === "PAPER_REVIEW" ? "Paper correction" : "Starting point"} · {resultOf(h)?.correct}/{resultOf(h)?.total}</summary><ul>{resultOf(h)?.topics.map(t=><li key={t.name}>{t.name} · {t.correct}/{t.total}</li>)}</ul></details>)}</section>}
  </div>;
}
