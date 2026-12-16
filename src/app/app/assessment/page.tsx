import { AssessmentFeedback } from "@/components/platform/app/AssessmentFeedback";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/server/db";
import { requireAuth } from "@/server/auth/session";
import { assertStudent } from "@/server/student/service";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { GENERAL, checkHref, circumstances, studyPreferences, examCheckItems, generalItems, itemsOf, latestCheck, nextCheckDate, resultOf } from "@/server/platform/learning-check";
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
  const activeDream = book.active;
  let hasExamCheck = false;
  if (general && result && activeDream) {
    const existing = await latestCheck(user.id, activeDream.code);
    hasExamCheck = !!existing || (await examCheckItems(prisma,user.id,activeDream.exam.id,[],"",activeDream.level)).length >= 3;
  }
  const afterTarget = !!row?.submittedAt && !!dream?.date && localDateKey(new Date(Math.max(Date.now(), due?.getTime() ?? 0)), book.timezone) > dream.date;
  const canStart = !row || (due && +due <= Date.now());
  let enoughQuestions = true;
  let questionCount = generalItems.length;
  if (dream && canStart && !afterTarget) {
    const used = await prisma.learningCheck.findMany({where:{userId:user.id,scope}, select:{items:true}});
    const pool = await examCheckItems(prisma,user.id,dream.exam.id,used.flatMap(itemsOf),result?.focus || result?.nextTopic || "",dream.level,result?.focusField);
    questionCount = pool.length;
    enoughQuestions = questionCount >= (result?.focus || result?.nextTopic ? 1 : 3);
  }
  const generalCheck = !general && !enoughQuestions ? await latestCheck(user.id, GENERAL) : null;
  const generalResult = resultOf(generalCheck);
  const unavailable = afterTarget && dream?.date
    ? <><p>Your target date is {formatDate(new Date(dream.date + "T12:00Z"))}. Choose a later date to continue practising after it.</p>
      <Link className="tp-btn" href={"/app/dream-book?edit=" + encodeURIComponent(scope)}>Edit target date</Link></>
    : <><p>{row ? "There are no fresh questions available for this follow-up yet. Your earlier results are saved." : "We don’t have a subject quiz for " + name + " yet, so there’s no exam-level result to show."}</p>
      {generalResult ? <><h3>Your general study skills</h3><p><strong>{generalResult.correct} of {generalResult.total} correct</strong> on the foundation check.</p><AssessmentFeedback general result={generalResult}/></> :
        <p>You can still check your reasoning, reading and attention with four free questions.</p>}
      <Link className="tp-btn" href={checkHref(GENERAL)}>{generalCheck?.submittedAt ? "See my general results" : generalCheck ? "Continue general assessment" : "Take the general assessment"}</Link></>;
  return <div className="learning-page">
    <header><Link href="/app">← My World</Link><p className="tp-eyebrow">My Assessment</p><h1>{name}</h1>
      <p>{general ? "Answer four questions about reasoning, numbers, attention and reading. EVA uses your answers to suggest one skill to practise. Your results and study preferences are free." : "Your exam assessment checks subject knowledge for " + name + ". It shows how you did on the topics sampled and suggests what to practise next."}</p>
    </header>
    {params.notice === "bank" && enoughQuestions && <p role="status" className="tp-note">There aren’t enough fresh, reviewed questions for this check yet. Your earlier work is saved. You can continue with your other study activities.</p>}
    {params.notice === "incomplete" && <p role="alert">Choose one answer for each question before submitting.</p>}
    {!row && <section className="world-card"><h2>{!enoughQuestions ? "What you can do today" : general ? "Check your study skills" : "Find your first topic to practise"}</h2>
      {enoughQuestions ? <><p>{questionCount} questions · Free · At your own pace</p>
        <p>{general ? "When you finish, you’ll see your answers, explanations and your next step." : "You’ll see a breakdown by subject. Review a missed answer, then try fresh questions on that topic when available to see how you did."}</p>
        <form action={startCheck}><input name="scope" type="hidden" value={scope}/><button className="tp-btn">Start assessment</button></form></> : unavailable}</section>}
    {row && !row.submittedAt && <form action={submitCheck} className="learning-form">
      <input type="hidden" name="id" value={row.id}/>
      {items.map((q,i)=><fieldset key={q.id} className="world-card"><legend>{i+1}. {q.stem}</legend>
        {q.options.map((o,j)=><label key={j}><input type="radio" required name={"q"+i} value={j}/>{o}</label>)}</fieldset>)}
      {general && <label className="world-card">What shapes your study time? (optional)<select name="circumstances" defaultValue=""><option value="">Prefer to skip</option>{circumstances.map(x=><option key={x}>{x}</option>)}</select></label>}
      <button className="tp-btn">Save my assessment</button>
    </form>}
    {row?.submittedAt && result && <>
      <section className="world-card"><h2>Your results</h2><p><strong>{result.correct} of {result.total} correct</strong> · {formatDate(row.submittedAt)}</p>
        <AssessmentFeedback general={general} result={result}/>
        <h3>{general ? "Skills checked" : "Subjects checked"}</h3>
        <ul>{result.subjects.map(s=><li key={s.name}>{s.name} · {s.correct}/{s.total}</li>)}</ul>
        {result.comparison && <p>On {result.comparison.name} you answered {result.comparison.previousCorrect}/{result.comparison.previousTotal} correctly before review and {result.comparison.correct}/{result.comparison.total} on fresh questions afterwards.</p>}
        {result.sourcePaper && <Link className="world-link" href={"/app/daily/"+result.sourcePaper+"/result#review"}>Open the original paper review →</Link>}
        {result.nextTopic && <p>You answered this set correctly. Your next mission returns to <strong>{result.nextTopic}</strong>, which you missed on an earlier check.</p>}
        {items.map((q,i)=><details key={q.id}><summary>{answers[i]===q.key ? "Correct" : "Review"} · {q.stem}</summary><p>Your answer: {q.options[answers[i]]}</p><p><b>{q.options[q.key]}</b> · {q.explanation}</p></details>)}
      </section>
      <section className="world-card"><h2>Your next mission</h2>
        {general ? (hasExamCheck && activeDream
          ? <><p>Use your {activeDream.exam.shortName || activeDream.exam.name} assessment to choose a subject to practise.</p><Link className="tp-btn" href={checkHref(activeDream.code)}>Open exam assessment</Link></>
          : <><p>{activeDream ? "Open your study plan to see your other practice options." : "Choose an exam to plan your next practice session."}</p><Link className="tp-btn" href="/app/dream-book">Open Dream Book</Link></>) :
          result.focus && !row.reviewedAt ? <form action={finishCorrection}><p>Open the explanations above. Explain the missed step in your own words, then schedule a fresh check.</p><input type="hidden" name="id" value={row.id}/><button className="tp-btn">I reviewed my mistakes</button></form> :
          afterTarget || !enoughQuestions ? unavailable : due && +due <= Date.now() ? <form action={startCheck}><input type="hidden" name="scope" value={scope}/><button className="tp-btn">Start fresh reassessment</button></form> :
          <p>Your next {result.focus || result.nextTopic ? (result.focus || result.nextTopic) + " check" : "assessment"} opens {due && formatDateTime(due)} IST.</p>}
      </section>
    </>}
    {general && result && <details className="world-card"><summary>My study preferences (optional)</summary><p>EVA uses these choices to tailor study suggestions. You can change them on the free plan.</p>
      <form action={saveStudyPreferences} className="learning-form">{(Object.keys(studyPreferences) as (keyof typeof studyPreferences)[]).map(k=><label key={k}>{k==="circumstances" ? "What shapes your study time?" : k==="challenge" ? "What tends to get in the way?" : "How would you like to practise?"}
        <select name={k} defaultValue={result[k] ?? ""}><option value="">Prefer to skip</option>{studyPreferences[k].map(v=><option key={v}>{v}</option>)}</select></label>)}<button className="tp-btn">Save preferences</button></form></details>}
    {params.notice==="saved" && <p role="status">Your preferences apply now. You can change them here anytime.</p>}
    {history.some(h=>h.submittedAt) && <section className="world-card"><h2>Assessment history</h2>{history.filter(h=>h.submittedAt).map(h=><details key={h.id}><summary>{formatDate(h.submittedAt)} · {h.kind === "REASSESSMENT" ? "Fresh check" : h.kind === "PAPER_REVIEW" ? "Paper correction" : "Starting point"} · {resultOf(h)?.correct}/{resultOf(h)?.total}</summary><ul>{resultOf(h)?.topics.map(t=><li key={t.name}>{t.name} · {t.correct}/{t.total}</li>)}</ul></details>)}</section>}
  </div>;
}
