"use client";
import { PaperCountInput } from "./PaperCountInput";
import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { EVA } from "@/components/eva/eva-companion";
import { finishTrainingSetup } from "@/server/actions/training-setup";
import { earliestExamDate, targetDateHint } from "@/shared/exam-target-date";
import { levels } from "@/shared/studio-plan";
import { startingPoints, startingAdvice, intensities, priorExperiences, type PriorAttempt, type SetupExam } from "@/shared/training-setup";
import { PaperGapField } from "./PaperGapField";
import { validPaperGap, validPaperCount } from "@/shared/daily-workload";
import { Icon } from "../Icon";
import "./training-setup.css";

const paceNotes = { Light: "A short review after each exam", Balanced: "Time for practice and review", Focused: "A longer review of difficult questions" };
const stageNames = ["Starting point", "Coaching pace", "Daily routine", "Exam experience", "First exam"];
const formatTime = (n: number) => [Math.floor(n / 60), n % 60].map(v => String(v).padStart(2, "0")).join(":");

type AttemptDraft = {kind?:"first"|"returning"; experience?:typeof priorExperiences[number]; rankKnown?:"known"|"unknown"; rank?:string};
function completedAttempt(draft?:AttemptDraft):PriorAttempt|null {
  if (draft?.kind==="first") return {kind:"first"};
  if (draft?.kind!=="returning" || !draft.experience || !draft.rankKnown) return null;
  const rank=draft.rankKnown==="known" ? Number(draft.rank) : null;
  if (rank!==null && (!Number.isSafeInteger(rank) || rank<1 || rank>2147483647)) return null;
  return {kind:"returning",experience:draft.experience,rank};
}

export function EvaTrainingSetup({ saved, alternatives, currentCode, initialIntensity, firstName }: {
  saved: SetupExam[]; alternatives: SetupExam[]; currentCode: string; initialIntensity: (typeof intensities)[number]; firstName: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(0);
  const [startingPoint, setStartingPoint] = useState<(typeof startingPoints)[number] | null>(null);
  const [intensity, setIntensity] = useState(initialIntensity);
  const [exams, setExams] = useState(saved);
  const preferred = saved.find(e => e.code === currentCode) ?? saved[0];
  const [firstExam, setFirstExam] = useState(preferred?.code ?? "");
  const [editing, setEditing] = useState(preferred?.code ?? saved[0]?.code ?? "");
  const [error, setError] = useState("");
  const [pending, submit] = useTransition();
  const exam = exams.find(e => e.code === editing);
  const first = exams.find(e => e.code === firstExam);
  const practice = exams;
  const [attempts,setAttempts]=useState<Record<string,AttemptDraft>>({});
  const attempt=attempts[editing] ?? {};
  function updateAttempt(change:Partial<AttemptDraft>) {
    setError("");
    setAttempts(previous=>({...previous,[editing]:{...previous[editing],...change}}));
  }
  useLayoutEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => element?.close();
  }, []);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [step]);
  function update(changes: Partial<SetupExam>) {
    setError("");
    setExams(list => list.map(e => e.code === editing ? { ...e, ...changes } : e));
  }
  function add(code: string) {
    const added = alternatives.find(e => e.code === code);
    if (added) { setExams([...saved, added]); setEditing(code); setFirstExam(code); setError(""); }
  }
  function next() {
    setError("");
    if (!startingPoint) { setError("Choose the starting point that feels closest to yours."); return; }
    if (step >= 2) {
      if (!first) { setError("Choose an exam with daily practice to continue."); return; }
      const missingDate = practice.find(e => !e.date || e.date < earliestExamDate());
      if (missingDate) { setEditing(missingDate.code); setStep(2); setError("Choose a target date at least 7 days from today for " + missingDate.name + "."); return; }
      const invalid = practice.find(e => !Number.isInteger(e.minutes) || e.minutes < 15 || e.minutes > 1440 ||
        !Number.isInteger(e.start) || e.start < 0 || e.start > 1439 || (e.papers > 1 && !validPaperGap(e.gap ?? 45)) || !validPaperCount(e.papers));
      if (invalid) { setEditing(invalid.code); setStep(2); setError("Check the daily revision time, paper count and start time for " + invalid.name + "."); return; }
    }
    if (step===2) setEditing(exams[0].code);
    if (step===3) {
      if (!completedAttempt(attempt)) {setError("Tell me about this attempt. If you don’t have a rank, choose that option.");return;}
      const remaining=exams.find(e=>!completedAttempt(attempts[e.code]));
      if (remaining) {setEditing(remaining.code);return;}
    }
    if (step < 4) { setStep(step + 1); return; }
    submit(async () => {
      try {
      const problem = await finishTrainingSetup({ startingPoint, intensity, firstExam,
        routines: exams.map(({ code, date, level, minutes, papers, start, gap }) => ({ code, date, level, minutes, papers, start, gap, priorAttempt:completedAttempt(attempts[code])! })) });
      if (problem) setError(problem);
      } catch (cause) { unstable_rethrow(cause); setError("Couldn’t save your routine. Try again in a moment."); }
    });
  }
  return <dialog ref={dialog} className="eva-setup" aria-labelledby="eva-prompt" onCancel={e => e.preventDefault()}>
    <div className="eva-setup-head"><div className="eva-setup-guide"><EVA compact state={pending ? "working" : step >= 3 ? "encouraging" : "listening"} /><div><strong>EVA</strong><small>Your training mentor</small></div></div>
      <span>{step + 1} of {stageNames.length}</span></div>
    <div className="eva-setup-progress" aria-hidden="true">{stageNames.map((s, i) => <i key={s} data-active={i <= step} />)}</div>
    <form onSubmit={e => { e.preventDefault(); if (!pending) next(); }}>
    <div className="eva-setup-body" key={step}>
      <p className="eva-stage">{stageNames[step]}</p>
      <h2 ref={heading} tabIndex={-1} id="eva-prompt">{[
        "Where are you starting from" + (firstName ? ", " + firstName : "") + "?",
        "How much of a push would you like?",
        saved.length ? "Does your Dream Book still fit?" : "What are you preparing for?",
        "Have you taken "+(exam?.name || "this exam")+" before?",
        "Which exam shall we start with?",
      ][step]}</h2>
      {step === 0 && <><p>Let me get to know you before your first daily exam. Which best describes your preparation today?</p>
        <div className="eva-choice-list">{startingPoints.map(value => <button type="button" key={value} aria-pressed={startingPoint === value} onClick={() => { setStartingPoint(value); setError(""); }}>{value}<Icon name={startingPoint === value ? "check" : "chevron-right"} size={17} /></button>)}</div></>}
      {step === 1 && <><p>We’ll make room for an exam every day. Choose the review pace you want me to build around it.</p>
        <div className="eva-choice-list">{intensities.map(value => <button type="button" key={value} aria-pressed={intensity === value} onClick={() => setIntensity(value)}><span><b>{value}</b><small>{paceNotes[value]} · {value === "Light" ? 5 : value === "Focused" ? 15 : 10} min</small></span>{intensity === value && <Icon name="check" size={17} />}</button>)}</div></>}
      {step === 2 && <><p>{saved.length ? "I’ve brought in your saved exams. Keep your settings or adjust each exam to fit the time you have." : "Choose an exam, then set the level and time that work for you."}</p>
        {alternatives.length > 0 && <label>Choose a daily practice exam<select value={firstExam} onChange={e => add(e.target.value)} required><option value="">Select an exam</option>{alternatives.map(e => <option key={e.code} value={e.code}>{e.name}</option>)}</select></label>}
        {exams.length > 1 && <label>Exam to review<select value={editing} onChange={e => setEditing(e.target.value)}>{exams.map(e => <option key={e.code} value={e.code}>{e.name}</option>)}</select></label>}
        {exam && <fieldset><legend>{exam.name}</legend><div className="eva-field-grid">
          <label>Preparation level<select value={exam.level} onChange={e => update({ level: e.target.value as SetupExam["level"] })}>{levels.map(l => <option value={l} key={l}>{l[0] + l.slice(1).toLowerCase()}</option>)}</select></label>
          <label>Target date<input type="date" required min={earliestExamDate()} value={exam.date} onChange={e=>update({date:e.target.value})}/><small>{targetDateHint}</small></label>
          <label>Papers per day<PaperCountInput value={exam.papers} onChange={papers => update({ papers })} /></label>
          <label>Daily revision time (minutes)<small>Review mistakes outside timed papers.</small><input type="number" min={15} max={1440} step={1} value={exam.minutes || ""} required onChange={e => update({ minutes: Number(e.target.value) })} /></label>
          <label>Daily exam start time (IST)<input type="time" required value={Number.isFinite(exam.start) ? formatTime(exam.start) : ""} onChange={e => { const [h, m] = e.target.value.split(":").map(Number); update({ start: h * 60 + m }); }} /></label>
          {exam.papers > 1 && <PaperGapField value={exam.gap ?? 45} onChange={gap=>update({gap})} />}
        </div></fieldset>}
        {!practice.length && !alternatives.length && <p>No daily practice exams are available yet. <a href="mailto:hello@toprankai.online">Contact TopRank support</a>.</p>}
      </>}
      {step === 3 && exam && <>
        <p>I’ll use your experience with {exam.name} to tailor your practice and explanations.</p>
        <div className="eva-choice-list">{(["first","returning"] as const).map(kind=><button type="button" key={kind} aria-pressed={attempt.kind===kind} onClick={()=>updateAttempt({kind})}>{kind==="first" ? "This will be my first attempt" : "I’ve taken this exam before"}</button>)}</div>
        {attempt.kind==="first" && <p>We’ll start with the format and work through the basics together.</p>}
        {attempt.kind==="returning" && <>
          <label>How did your last attempt feel?<select value={attempt.experience ?? ""} onChange={e=>updateAttempt({experience:e.target.value as AttemptDraft["experience"]})}>
            <option value="" disabled>Select your experience</option>{priorExperiences.map(v=><option key={v}>{v}</option>)}</select></label>
          <label>Do you know your previous rank?<select value={attempt.rankKnown ?? ""} onChange={e=>updateAttempt({rankKnown:e.target.value as AttemptDraft["rankKnown"]})}>
            <option value="" disabled>Select an answer</option><option value="known">I know my rank</option><option value="unknown">I don’t have a rank to share</option></select></label>
          {attempt.rankKnown==="known" && <label>Previous rank<input required type="number" min="1" max="2147483647" step="1" value={attempt.rank ?? ""} onChange={e=>updateAttempt({rank:e.target.value})}/></label>}
        </>}
      </>}
      {step === 4 && first && <><p>{startingPoint && startingAdvice[startingPoint]}</p>
        <label>First daily exam<select value={firstExam} onChange={e => setFirstExam(e.target.value)}>{practice.map(e => <option key={e.code} value={e.code}>{e.name}</option>)}</select></label>
        <dl className="eva-routine-summary">{[["Target date",first.date],["Difficulty",first.level.toLowerCase()],["Papers each day",first.papers],["First sitting",formatTime(first.start)+" IST"],["Daily revision time",first.minutes+" minutes"]].map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <p>You can adjust your routine later in Dream Book.</p></>}
    </div>
    {error && <p className="dream-error" role="alert">{error}</p>}
    <footer>{step > 0 && <button type="button" className="tp-btn tp-btn-ghost" disabled={pending} onClick={() => { setError(""); setStep(step-1); }}>Back</button>}
      <button type="submit" className="tp-btn" disabled={pending}>{pending ? "Saving your routine…" : step === 4 ? "Go to my daily exam" : "Continue"} <Icon name="arrow-right" size={16}/></button></footer>
    </form>
  </dialog>;
}
