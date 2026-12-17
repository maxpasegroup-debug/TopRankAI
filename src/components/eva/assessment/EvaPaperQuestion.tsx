"use client";

import { uploadExamDrawing } from "@/server/actions/exam-drawing";
import { useEffect, useMemo, useRef, useState } from "react";
import { questionRevealFrame, questionRevealPlan } from "./question-reveal";

export type PaperQuestion = {
  id: string; figureAlt?: string | null; position: number; text: string; type: string; section: string;
  subject: string; topic: string | null; difficulty: string;
  options: { id: string; code: string; text: string }[];
};
type Props = {
  moreBlocks?: boolean;
  attemptId?:string;
  adaptive?:boolean;
  onUploadChange?:(active:boolean)=>void;
  question: PaperQuestion; selected: string[]; locked: boolean;
  index: number; total: number; flagged: boolean; saving: boolean;
  onRevealChange: (id: string, active: boolean) => void;
  onSelect: (id: string) => void; onNumber: (value: string) => void; onFlag: () => void;
  onBack: () => void; onNext: () => void;
};

function RevealCopy({ full, visible, cursor = false }: { full: string; visible: string; cursor?: boolean }) {
  return <span aria-hidden="true" className="c10-reveal-copy">
    <span className="c10-reveal-reserve">{full}</span><span>{visible}{cursor && <i className="c10-type-cursor" />}</span>
  </span>;
}

async function compressPhoto(file:File) {
  if (file.size>20000000 || !["image/png","image/jpeg","image/webp"].includes(file.type)) throw new Error();
  const image=await createImageBitmap(file);
  const scale=Math.min(1,1280/Math.max(image.width,image.height));
  const canvas=document.createElement("canvas");
  canvas.width=Math.round(image.width*scale);
  canvas.height=Math.round(image.height*scale);
  const context=canvas.getContext("2d")!;
  context.fillStyle="#fff";
  context.fillRect(0,0,canvas.width,canvas.height);
  context.drawImage(image,0,0,canvas.width,canvas.height);
  image.close();
  const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",0.82));
  if (!blob || blob.size>850000) throw new Error();
  return new File([blob],"work.jpg",{type:"image/jpeg"});
}

export function EvaPaperQuestion({ onUploadChange, moreBlocks, attemptId, adaptive, question, selected, locked, index, total, flagged, saving,
  onRevealChange, onSelect, onNumber, onFlag, onBack, onNext }: Props) {
  const [uploading,setUploading]=useState(false);
  const [uploadError,setUploadError]=useState("");
  const [version,setVersion]=useState(0);
  const written=question.type==="WRITTEN",drawing=question.type==="DRAWING";
  async function attach(file:File) {
    if (!attemptId || uploading) return;
    setUploading(true);
    onUploadChange?.(true);
    setUploadError("");
    try {
      const result=await uploadExamDrawing(attemptId,question.id,await compressPhoto(file));
      if (result.ok) { onNumber(result.id); setVersion(v=>v+1); }
      else setUploadError(result.message);
    } catch { setUploadError("Upload failed. Try a smaller JPEG, PNG or WebP photo under 20 MB."); }
    finally { setUploading(false); onUploadChange?.(false); }
  }
  const choiceKey=JSON.stringify(question.options.map(option => option.text));
  const plan=useMemo(()=>questionRevealPlan(question.text,JSON.parse(choiceKey) as string[]),[question.text,choiceKey]);
  const [elapsed,setElapsed]=useState(()=>adaptive || selected.length > 0?Infinity:0),heading=useRef<HTMLHeadingElement>(null);
  const startedWithAnswer=useRef(adaptive || selected.length > 0),done=elapsed>=plan.total;
  useEffect(()=>{
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
    heading.current?.focus({preventScroll:true});
    if(startedWithAnswer.current||reduced.matches){setElapsed(Infinity);return;}
    let frame=0,last=0,progress=0,ended=false;
    function tick(now:number){if(ended)return;if(!document.hidden){progress+=last?Math.min(100,now-last):0;setElapsed(current=>current===Infinity?current:progress);}last=now;if(progress<plan.total)frame=requestAnimationFrame(tick);}
    function motion(){if(reduced.matches){ended=true;cancelAnimationFrame(frame);setElapsed(Infinity);}}
    reduced.addEventListener("change",motion);frame=requestAnimationFrame(tick);
    return()=>{ended=true;cancelAnimationFrame(frame);reduced.removeEventListener("change",motion);};
  },[plan]);
  useEffect(()=>{onRevealChange?.(question.id,!done);},[question.id,done,onRevealChange]);
  const shown=questionRevealFrame(plan,elapsed);
  const multiple = question.type === "MULTIPLE_CHOICE";
  const numerical = question.type === "NUMERICAL";
  return <form className="c10-conversation-card c10-question-card c10-eva-question" onSubmit={e => {
    e.preventDefault(); if (done && !locked && !uploading) onNext();
  }}>
    <div className="c10-question-voice">
      <div className="c10-question-top"><span className="c10-step-kicker">{question.section}</span><span>{index + 1}<small> / {total}</small></span></div>
      <h1 ref={heading} tabIndex={-1}><span className="sr-only">{question.text}</span>
        <RevealCopy full={question.text} visible={shown.question} cursor={elapsed < plan.questionDuration} /></h1>
      {question.figureAlt && <img src={"/api/questions/"+encodeURIComponent(question.id)+"/figure"} width={440} height={440} style={{width:"min(100%,440px)",height:"auto"}} alt={question.figureAlt} />}
    </div>
    <div className="c10-eva-answer-panel">
      <div className="c10-question-helper"><p className="c10-question-help">{drawing ? "Complete this task offline. Attach one clear photo of your work for EVA to estimate your marks." :
        written ? "Write your answer in English. EVA will estimate your marks." : numerical ? "Enter your numerical answer." : multiple ? "Select every correct answer." : "Choose one answer."}</p>
        {!done && <button type="button" className="c10-show-all" onClick={() => setElapsed(Infinity)}>Show all answers</button>}
      </div>
      <fieldset disabled={locked || !done} className="c10-answer-options" aria-busy={!done}><legend className="sr-only">Your answer</legend>
        {written ? <div style={{width:"100%"}}>
          <textarea className="tp-input" aria-label="Your written answer" rows={9} style={{width:"100%",minHeight:180,resize:"vertical"}}
            maxLength={6000} value={selected[0] ?? ""} onChange={e=>onNumber(e.target.value)} />
          <small>{selected[0]?.trim().split(/\\s+/).length ?? 0} words · {selected[0]?.length ?? 0} / 6,000 characters</small>
        </div> : drawing ? <div className="tp-stack tp-gap-12">
          {selected[0] && <img src={"/api/exam-drawings/"+encodeURIComponent(selected[0])+"?v="+version}
            alt="Your submitted work" style={{maxWidth:"100%",maxHeight:260,objectFit:"contain"}}/>}
          <input type="file" disabled={uploading} accept="image/png,image/jpeg,image/webp" aria-label="Attach a photo of your work"
            onChange={e=>{const file=e.currentTarget.files?.[0]; e.currentTarget.value=""; if (file) void attach(file);}}/>
          <small role="status">{uploading ? "Uploading…" : selected[0] ? "Photo attached. Choose another file to replace it." : "JPEG, PNG or WebP · up to 20 MB"}</small>
          {uploadError && <p role="alert">{uploadError}</p>}
        </div> : numerical ? <input className="tp-eva-number" aria-label="Numerical answer" inputMode="decimal" maxLength={120} value={selected[0] ?? ""}
          onChange={e => onNumber(e.target.value)} /> : question.options.map((option, i) =>
          <label key={option.id} className={`${selected.includes(option.id) ? "is-selected" : ""} ${shown.choices[i] ? "" : "c10-answer-hidden"}`}>
            <input type={multiple ? "checkbox" : "radio"} name={question.id} checked={selected.includes(option.id)}
              aria-label={option.text} onChange={() => onSelect(option.id)} />
            <span className="c10-choice-marker" aria-hidden="true">{selected.includes(option.id) ? "✓" : String.fromCharCode(65 + i)}</span>
            <RevealCopy full={option.text} visible={shown.choices[i]} />
          </label>)}
      </fieldset>
      <div className="c10-question-controls">
        {!adaptive && <button type="button" className="c10-back-button" disabled={index === 0 || locked || uploading} onClick={onBack}>Back</button>}
        {!adaptive && <button type="button" className="c10-flag-button" aria-pressed={flagged} onClick={onFlag} disabled={locked}><span aria-hidden="true">⚑</span> {flagged ? "Flagged for review" : "Flag for review"}</button>}
        <button type="submit" className="c10-button c10-next-button" disabled={!done || locked || uploading}>{saving ? "Saving…" : adaptive && moreBlocks ? selected.length ? "Next question" : "Skip question" : index === total - 1 ? moreBlocks ? "Review section" : "Review and submit" : "Next"}</button>
      </div>
    </div>
  </form>;
}
