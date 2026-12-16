"use client";

import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { EvaPortrait, type EvaState } from "@/components/eva/eva-companion";
import { coachingStyles, experiences, helpfulnessChoices, type ExamDayPrompt } from "@/shared/exam-day";
import { saveExamDayCheckIn } from "@/server/actions/exam-day";
import { Icon } from "../Icon";
import { toast } from "../AppToaster";
import "./exam-day.css";

type Stage = "exam" | "upcoming" | "experience" | "helpfulness" | "style" | "decision" | "switch";
const preceding:Partial<Record<Stage,Stage>> = {upcoming:"exam",experience:"exam",helpfulness:"experience",style:"helpfulness",decision:"style",switch:"decision"};
export function ExamDayConversation({prompt,firstName}:{prompt:ExamDayPrompt;firstName:string}) {
  const router=useRouter();
  const dialog=useRef<HTMLDialogElement>(null);

  const heading=useRef<HTMLHeadingElement>(null);
  const [stage,setStage]=useState<Stage>("exam");
  const [experience,setExperience]=useState<typeof experiences[number]|null>(null);
  const [helpfulness,setHelpfulness]=useState<typeof helpfulnessChoices[number]|null>(null);
  const [style,setStyle]=useState<typeof coachingStyles[number]|null>(null);
  const [feedback,setFeedback]=useState("");
  const tomorrow=new Date(Date.parse(prompt.today)+86400000).toISOString().slice(0,10);
  const [day,setDay]=useState(tomorrow);
  const [error,setError]=useState("");
  const [pending,start]=useTransition();
  const [closed,setClosed]=useState(false);
  useLayoutEffect(()=>{
    const element=dialog.current;
    if (!closed && element && !element.open) element.showModal();
    return ()=>element?.close();
  },[closed]);
  useEffect(()=>{ if (stage!=="exam") heading.current?.focus({preventScroll:true}); },[stage]);
  useEffect(()=>{
    function restore(event:PageTransitionEvent) { if (event.persisted) router.refresh(); }
    window.addEventListener("pageshow",restore);
    const channel=typeof BroadcastChannel==="function" ? new BroadcastChannel("toprank-exam-check-in") : null;
    if (channel) channel.onmessage=()=>router.refresh();
    return ()=>{
      window.removeEventListener("pageshow",restore);
      channel?.close();
    };
  },[router]);
  function go(next:Stage) {setError("");setStage(next);}
  function send(answer:object,reply:string,openMyWorld=false) {
    setError("");
    start(async()=>{
      try {
        const result=await saveExamDayCheckIn({code:prompt.code,date:prompt.date,...answer});
        if (!result.ok) { setError(result.message);return; }
        if (typeof BroadcastChannel==="function") {
          const updates=new BroadcastChannel("toprank-exam-check-in");
          updates.postMessage("saved");
          updates.close();
        }
        setClosed(true);
        toast.success(reply);
        if (openMyWorld || result.href!=="/app") router.push(result.href);
        else router.refresh();
      } catch {setError("I couldn’t save that just now. Your answers are still here. Try again.");}
    });
  }
  function finish(decision:"continue"|"pause"|"switch"|"new",reply:string,nextCode?:string) {
    send({action:"finish",experience,helpfulness,style,feedback,decision,nextCode},reply,decision==="switch");
  }
  if (closed) return null;
  const prettyDate=new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(prompt.date));
  const difficult=experience==="Difficult" || experience==="Mixed";
  const mood:EvaState = stage==="helpfulness" ? difficult ? "encouraging" : "success" :
    stage==="style" ? "listening" : stage==="experience" ? "encouraging" : stage==="decision" || stage==="switch" ? "encouraging" : "curious";
  const lines:Record<Stage,[string,string]>={
    exam:[firstName+", have you finished your "+prompt.name+" exam?",prompt.date===prompt.today ? "Today is the exam date you saved in Dream Book. How are things going?" : "You saved "+prettyDate+" as your target. I wanted to check how it went."],
    upcoming:["When should I check back?","Good luck with "+prompt.name+"! Pick a day or come back in a couple of hours."],
    experience:["How did the paper feel?","You’ve finished "+prompt.name+". Take a breath. I’d love to hear how it went for you."],
    helpfulness:["How helpful was I while you prepared?",experience==="Difficult" ? "That sounds tough. We can take our time with anything you want to revisit." : experience==="Mixed" ? "Some parts felt better than others. Thanks for telling me." : experience==="Better than expected" ? "That’s lovely to hear! I’m glad you walked out feeling good." : "Thanks for checking in. I’d like to know what worked for you."],
    style:["What could I do better for you?",helpfulness==="Very helpful" ? "I’m glad I could help. Is there something you’d like more of?" : helpfulness==="I needed more support" ? "Thank you for being honest. What would have made preparation easier?" : "Tell me how you’d like me to help next time."],
    decision:["What would you like to do while you wait for the result?","You can keep practising for "+prompt.name+" or pause its daily papers and reminders. Your work stays in Dream Book."],
    switch:["Which dream would you like to focus on?","I’ll pause "+prompt.name+" and make the dream you choose your current one."],
  };
  return <dialog className="exam-day-dialog" ref={dialog} onCancel={e=>e.preventDefault()} aria-labelledby="exam-day-question"><div className="exam-day-card">
    <div className="exam-day-speaker"><EvaPortrait decorative mood={mood}/><span>EVA</span><span className="exam-day-name">{prompt.name}</span></div>
    <div className="exam-day-content">
      <h2 id="exam-day-question" ref={heading} tabIndex={-1}>{lines[stage][0]}</h2>
      <p>{lines[stage][1]}</p>
      <fieldset disabled={pending} className="exam-day-fields" aria-labelledby="exam-day-question">
        {stage==="exam" && <div className="exam-day-options">
          <button onClick={()=>go("experience")}>Yes, I’ve finished</button>
          <button onClick={()=>go("upcoming")}>It’s still ahead</button>
        </div>}
        {stage==="upcoming" && <form className="exam-day-fields" onSubmit={e=>{e.preventDefault();send({action:"later",day},"I’ll check back on the day you chose.");}}>
          <label>Check back on<input required type="date" min={tomorrow} value={day} onChange={e=>setDay(e.target.value)}/></label>
          <div className="exam-day-options"><button className="tp-btn">Save reminder</button><button type="button" onClick={()=>send({action:"later"},"I’ll check back in a couple of hours.")}>In two hours</button></div>
        </form>}
        {stage==="experience" && <div className="exam-day-options">{experiences.map(v=><button key={v} onClick={()=>{setExperience(v);go("helpfulness");}}>{v}</button>)}</div>}
        {stage==="helpfulness" && <div className="exam-day-options">{helpfulnessChoices.map(v=><button key={v} onClick={()=>{setHelpfulness(v);go("style");}}>{v}</button>)}</div>}
        {stage==="style" && <>
          <div className="exam-day-options">{coachingStyles.map(v=><button key={v} aria-pressed={v===style} onClick={()=>{setStyle(v);setError("");}}>{v}</button>)}</div>
          <label>Anything else I should know? (optional)<textarea maxLength={600} rows={2} value={feedback} onChange={e=>setFeedback(e.target.value)} placeholder="What helped, or what you’d change"/></label>
          <small>I’ll use what you share to personalise my replies to you.</small>
        </>}
        {stage==="decision" && <div className="exam-day-options">
          <button onClick={()=>finish("continue","We’ll keep learning together for "+prompt.name+".")}>Keep learning for this dream</button>
          <button onClick={()=>finish("pause","Your daily papers are paused. Resume whenever you’re ready in Dream Book.")}>Pause until my result</button>
          {prompt.alternatives.length>0 && <button onClick={()=>go("switch")}>Pause and switch dreams</button>}
          <button onClick={()=>finish("new","Your dream is paused. Let’s choose your next one.")}>Pause and add a new dream</button>
        </div>}
        {stage==="switch" && <div className="exam-day-options">{prompt.alternatives.map(d=><button key={d.code} onClick={()=>finish("switch","Your current dream is now "+d.name+".",d.code)}>{d.name}</button>)}</div>}
        {preceding[stage] && <div className="exam-day-navigation">
          <button type="button" className="exam-day-back" onClick={()=>go(preceding[stage]!)}><Icon name="arrow-left" size={16}/> Back</button>
          {stage==="style" && <button type="button" className="tp-btn" onClick={()=>{if (style) go("decision");else setError("Choose the approach that fits you best.");}}>Continue <Icon name="arrow-right" size={16}/></button>}
        </div>}
      </fieldset>
      {pending && <small role="status">Saving your answer…</small>}
      {error && <p role="alert">{error}</p>}
    </div>
  </div></dialog>;
}
