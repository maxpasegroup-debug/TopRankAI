"use client";
import Link from "next/link";
import { unstable_rethrow, useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState, useTransition } from "react";
import { EvaPortrait } from "@/components/eva/eva-companion";
import { finishTrainingSetup } from "@/server/actions/training-setup";
import { earliestExamDate } from "@/shared/exam-target-date";
import { includedPapers, validPaperCount, validPaperGap } from "@/shared/daily-workload";
import { levels, reviewMinutes } from "@/shared/studio-plan";
import { confidenceLevels, intensities, priorExperiences, startingPoints, type Confidence, type PriorAttempt, type SetupExam } from "@/shared/training-setup";
import { PaperCountInput } from "./PaperCountInput";
import { PaperGapField } from "./PaperGapField";
import "./training-setup.css";

type Point = typeof startingPoints[number];
type Pace = typeof intensities[number];
type Turn = { screen:"welcome"|"review"|"routine"|"experience"|"summary"; code:string };
type Experience = { kind?:PriorAttempt["kind"]; experience?:typeof priorExperiences[number]; rank?:number|null; confidence?:Confidence };
type Props = { version:string|null; saved:SetupExam[]; alternatives:SetupExam[]; currentCode:string; initialIntensity:Pace; initialStartingPoint?:Point; firstName:string; editingProfile?:boolean };
const clock = (n:number) => Number.isInteger(n) ? [Math.floor(n/60),n%60].map(i=>String(i).padStart(2,"0")).join(":") : "";
const titleCase = (word:string) => word[0] + word.slice(1).toLowerCase();

function complete(a:Experience): PriorAttempt|null {
  if (!a.confidence) return null;
  if (a.kind==="first") return {kind:a.kind,confidence:a.confidence};
  if (a.kind==="returning" && a.experience && (a.rank==null || (Number.isSafeInteger(a.rank) && a.rank>0 && a.rank<=2147483647)))
    return {kind:a.kind,confidence:a.confidence,experience:a.experience,rank:a.rank??null};
  return null;
}
function Choices<T extends string>({options,value,onPick,label}:{options:readonly T[];value?:T;onPick:(v:T)=>void;label:string}) {
  return <div className="eva-options" role="group" aria-label={label}>{options.map(o=><button type="button" aria-pressed={value===o} key={o} onClick={()=>onPick(o)}>{o}</button>)}</div>;
}
export function EvaTrainingSetup({version,saved,alternatives,currentCode,initialIntensity,initialStartingPoint,firstName,editingProfile=false}:Props) {
  const router = useRouter();
  const [exams,setExams]=useState(saved);
  const [first,setFirst]=useState(saved.find(e=>e.code===currentCode)?.code ?? saved[0]?.code ?? "");
  const [point,setPoint]=useState(initialStartingPoint);
  const [pace,setPace]=useState(initialIntensity);
  const [answers,setAnswers]=useState<Record<string,Experience>>(()=>Object.fromEntries(saved.map(e=>[e.code,e.priorAttempt??{}])));
  const [history,setHistory]=useState<Turn[]>([{screen:editingProfile && saved.length && initialStartingPoint && saved.every(e=>complete(e.priorAttempt??{})) ? "summary":"welcome",code:first}]);
  const [error,setError]=useState("");
  const [pending,transition]=useTransition();
  const dialog=useRef<HTMLDialogElement>(null),heading=useRef<HTMLHeadingElement>(null);
  const turn=history[history.length-1], screen=turn.screen, exam=exams.find(e=>e.code===turn.code);
  const attempt=answers[turn.code]??{};
  useLayoutEffect(()=>{const el=dialog.current!; el.showModal(); return ()=>el.close();},[]);
  useLayoutEffect(()=>{dialog.current?.querySelector(".eva-setup-body")?.scrollTo(0,0);heading.current?.focus({preventScroll:true});},[turn]);
  function go(screen:Turn["screen"],code=turn.code) {setError("");setHistory(h=>[...h,{screen,code}]);}
  function update(fields:Partial<SetupExam>) {setError("");setExams(list=>list.map(e=>e.code===turn.code?{...e,...fields}:e));}
  function answer(fields:Experience) {setError("");setAnswers(all=>({...all,[turn.code]:{...all[turn.code],...fields}}));}
  function pickExam(code:string) {
    setFirst(code);
    if (!saved.length) setExams(alternatives.filter(e=>e.code===code));
  }
  function issue(e:SetupExam) {
    const original=saved.find(row=>row.code===e.code)?.date;
    if (!e.date || (e.date!==original && e.date<earliestExamDate())) return "Choose a target date at least seven days ahead.";
    if (!validPaperCount(e.papers) || !Number.isInteger(e.minutes) || e.minutes<15 || e.minutes>1440 || !Number.isInteger(e.start) || e.start<0 || e.start>1439 || (e.papers>1 && !validPaperGap(e.gap??45))) return "Check the paper count, time and gap for this exam.";
    return "";
  }
  function next() {
    setError("");
    if (screen==="welcome") {
      if (!point || !first) {setError("Choose your starting point and the exam you want to focus on.");return;}
      go("review",first);return;
    }
    if (screen==="review") {go(history.some(t=>t.screen==="summary")?"summary":"routine",first);return;}
    if (screen==="routine" && exam) {const problem=issue(exam);if(problem){setError(problem);return;}go("experience");return;}
    if (screen==="experience" && exam) {
      if (!complete(attempt)) {setError("Tell me about your confidence and exam experience so I can tailor your practice.");return;}
      const ordered=[...exams.filter(e=>e.code===first),...exams.filter(e=>e.code!==first)];
      const nextExam=ordered[ordered.findIndex(e=>e.code===exam.code)+1];
      if (history.some(t=>t.screen==="summary")) go("summary");
      else if(nextExam) go("routine",nextExam.code);
      else go("summary");
      return;
    }
    if (!point) {go("welcome");return;}
    for(const row of exams){
      if(issue(row)){go("routine",row.code);setError(issue(row));return;}
      if(!complete(answers[row.code]??{})){go("experience",row.code);return;}
    }
    transition(async()=>{
      try {const problem=await finishTrainingSetup({startingPoint:point,intensity:pace,firstExam:first,
        routines:exams.map(e=>({...e,priorAttempt:complete(answers[e.code])!}))},editingProfile,version);
        if(problem)setError(problem);
      } catch(e){unstable_rethrow(e);setError("Your preferences couldn’t be saved. Please try again.");}
    });
  }
  const title=screen==="welcome" ? "Where are you starting from"+(firstName?", "+firstName:"")+"?" :
    screen==="review" ? "How much time would you like to set aside after a paper?" :
    screen==="routine" ? "When would you like to practise for "+exam?.name+"?" :
    screen==="experience" ? "How do you feel about "+exam?.name+"?" : "Does this feel right for you?";
  return <dialog ref={dialog} className="eva-setup" data-editing-profile={editingProfile} aria-labelledby="eva-prompt" onCancel={e=>{
    e.preventDefault();
    if (editingProfile && !pending) router.replace("/app/profile", { scroll: false });
  }}>
    <header className="eva-setup-head"><EvaPortrait decorative mood={pending?"working":"encouraging"}/><strong>EVA</strong>{editingProfile && !pending && <Link href="/app/profile" replace scroll={false}>Close</Link>}</header>
    <form onSubmit={e=>{e.preventDefault();if(!pending)next();}}>
    <div className="eva-setup-body"><h2 id="eva-prompt" tabIndex={-1} ref={heading}>{title}</h2>
    {screen==="welcome" && <><Choices label="Starting point" options={startingPoints} value={point} onPick={setPoint}/>
      {(saved.length!==1 || !first) && <label>Which exam shall we start with?<select value={first} required onChange={e=>pickExam(e.target.value)}><option value="" disabled>Choose an exam</option>{(saved.length?saved:alternatives).map(e=><option key={e.code} value={e.code}>{e.name}</option>)}</select></label>}
      {!saved.length && !alternatives.length && <p>You can add an exam in <Link href="/app/dream-book">Dream Book</Link>.</p>}</>}
    {screen==="review" && <><p>Your paper results show the answers and explanations. You can also revise with your books or online resources. This is time you plan for yourself.</p>
      <div className="eva-options" role="group" aria-label="Planned review time">{intensities.map(p=><button type="button" key={p} aria-pressed={pace===p} onClick={()=>setPace(p)}>{reviewMinutes[p]} minutes</button>)}</div></>}
    {screen==="routine" && exam && <><div className="eva-field-grid">
      <label>Preparation level<select value={exam.level} onChange={e=>{const level=e.target.value as SetupExam["level"];update({level,...(exam.papers===includedPapers(exam.level)?{papers:includedPapers(level)}:{})});}}>{levels.map(l=><option key={l} value={l}>{titleCase(l)}</option>)}</select></label>
      <label>Papers per day<PaperCountInput value={exam.papers} onChange={papers=>update({papers})}/><small>Suggested for this level: {includedPapers(exam.level)}. Choose your own count.</small></label>
      <label>Target date<input type="date" required value={exam.date} min={exam.date && saved.some(e=>e.code===exam.code&&e.date===exam.date) && exam.date<earliestExamDate()?exam.date:earliestExamDate()} onChange={e=>update({date:e.target.value})}/></label>
      <label>Daily start time (IST)<input type="time" required value={clock(exam.start)} onChange={e=>{const [h,m]=e.target.value.split(":").map(Number);update({start:h*60+m});}}/></label>
      <label>Daily revision budget (min)<input type="number" required min={15} max={1440} value={exam.minutes||""} onChange={e=>update({minutes:Number(e.target.value)})}/></label>
      {exam.papers>1 && <PaperGapField value={exam.gap??45} onChange={gap=>update({gap})}/>}
    </div></>}
    {screen==="experience" && exam && <><fieldset><legend>How confident are you today?</legend><Choices label="Confidence" options={confidenceLevels} value={attempt.confidence} onPick={confidence=>answer({confidence})}/></fieldset>
      <fieldset><legend>Have you taken this exam before?</legend><div className="eva-options">{(["first","returning"] as const).map(k=><button type="button" key={k} aria-pressed={attempt.kind===k} onClick={()=>answer({kind:k})}>{k==="first"?"This is my first attempt":"I’ve taken it before"}</button>)}</div></fieldset>
      {attempt.kind==="returning" && <><fieldset><legend>How did your last attempt feel?</legend><Choices label="Last attempt" options={priorExperiences} value={attempt.experience} onPick={experience=>answer({experience})}/></fieldset>
      <label>Previous rank (optional)<input type="number" min={1} max={2147483647} step={1} value={attempt.rank??""} onChange={e=>answer({rank:e.target.value?e.target.valueAsNumber:null})}/></label></>}</>}
    {screen==="summary" && <><p>You’ve set aside {reviewMinutes[pace]} minutes after each paper. I’ll use AI to tailor practice and explanations to each exam, your preferences and your assessment results.</p>
      {exams.map(e=><button className="eva-summary-exam" key={e.code} type="button" onClick={()=>go("routine",e.code)}><strong>{e.name}</strong><small>{titleCase(e.level)} · {e.papers} {e.papers===1?"paper":"papers"} a day · {clock(e.start)} IST · {e.date}</small></button>)}
      {editingProfile && <button className="tp-btn tp-btn-ghost" type="button" onClick={()=>go("welcome",first)}>Edit study preferences</button>}</>}
    {error && <p className="dream-error" role="alert">{error}</p>}</div>
    <footer>{history.length>1 && <button type="button" className="eva-back" disabled={pending} onClick={()=>{setError("");setHistory(h=>h.slice(0,-1));}}>← Back</button>}
      <button className="tp-btn" type="submit" disabled={pending}>{pending?"Saving…":screen==="summary"?"Save my preferences":"Continue"}</button></footer>
    </form></dialog>;
}
