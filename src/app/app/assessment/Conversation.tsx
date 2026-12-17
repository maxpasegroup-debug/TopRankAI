"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useFormStatus } from "react-dom";
import { EVA } from "@/components/eva/eva-companion";
import { answerDiscovery, saveInterview } from "@/server/actions/discovery";
import { interview, checkIn, type Answers } from "@/shared/discovery";

export function Submit({children}:{children:React.ReactNode}) {
  const {pending}=useFormStatus();
  return <button type="submit" className="tp-btn" disabled={pending}>{pending?"Saving…":children}</button>;
}

export function Interview({scope,values,fields,done,back,voice}:{
  scope:string;values:Answers;fields:string[];voice:boolean;done:string;back:string;
}) {
  const router=useRouter();
  const [answers,setAnswers]=useState(values);
  const [position,setPosition]=useState(0);
  const [pending,transition]=useTransition();
  const [error,setError]=useState(false);
  const questions=(scope==="general"?interview:checkIn).filter(q=>fields.includes(q[0]) && (q[0]!=="score" || answers.attempt!=="First attempt"));
  const index=Math.min(position,questions.length-1);
  const [field,prompt,...options]=questions[index];
  const last=index===questions.length-1;
  function save(answer:string){
    const finish=last || (field==="attempt" && answer==="First attempt" && questions[index+1]?.[0]==="score" && index+2===questions.length);
    const next=index+1;
    setError(false);
    transition(async()=>{
      try{
        await saveInterview({scope,field,answer,finish,position:next});
        setAnswers(prev=>({...prev,[field]:answer,...(field==="attempt" && answer==="First attempt"?{score:""}:{})}));
        if(finish){router.push(done);return;}
        setPosition(next);
      } catch {setError(true);}
    });
  }
  return <section className="discovery-card discovery-talk">
    <div className="discovery-eva"><EVA compact state={pending?"thinking":"curious"}/><span>EVA · {scope==="general"?"Getting to know you":"Your exam check-in"}</span></div>
    <h2 aria-live="polite">{prompt}</h2>
    {voice && <ReadPrompt text={prompt+" "+options.join(". ")}/>}
    <div className="discovery-answers" key={field}>
      {options.map(option=><button type="button" key={option} disabled={pending} aria-pressed={answers[field]===option} onClick={()=>save(option)}>{option}</button>)}
    </div>
    <p>Choose an answer to continue. I’ll save it so you can pause anytime.</p>
    {error && <p role="alert">I couldn’t save your choice. Please try again.</p>}
    <div className="discovery-actions">
      {index>0 && <button type="button" disabled={pending} onClick={()=>setPosition(index-1)}>Back</button>}
      <button type="button" disabled={pending} onClick={()=>router.push(back)}>Pause</button>
    </div>
  </section>;
}

function ReadPrompt({text}:{text:string}) {
  const [enabled,setEnabled]=useState(false);
  useEffect(()=>{
    if(!window.speechSynthesis) return;
    setEnabled(true);
    return ()=>window.speechSynthesis.cancel();
  },[text]);
  if(!enabled) return null;
  return <div className="discovery-actions"><button onClick={()=>{
    speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }}>Read aloud</button><button onClick={()=>speechSynthesis.cancel()}>Stop</button></div>;
}

export function Preparing(){
  const router=useRouter();
  useEffect(()=>{
    const timer=setInterval(()=>{if(!document.hidden)router.refresh();},10000);
    return ()=>clearInterval(timer);
  },[router]);
  return <p role="status">I’m preparing and reviewing questions against the syllabus. This can take a few minutes. You can leave this page and return later.</p>;
}

export function DreamPicker({options,current,editing}:{options:{name:string;code:string}[];current:string;editing:boolean}){
  const router=useRouter();
  return <label className="dream-picker">Selected dream
    <select value={current} onChange={e=>router.push("/app/assessment?dream="+encodeURIComponent(e.target.value)+(editing?"&view=preferences":""))}>
      {options.map(d=><option key={d.code} value={d.code}>{d.name}</option>)}
    </select>
  </label>;
}

function Pace({limit}:{limit:number}){
  const [remaining,setRemaining]=useState(limit);
  useEffect(()=>{
    const timer=setInterval(()=>{if(!document.hidden)setRemaining(s=>Math.max(0,s-1));},1000);
    return ()=>clearInterval(timer);
  },[]);
  return <b role="timer" className="discovery-eva">{remaining?"Target pace · "+remaining+"s left":"Time target reached · Finish at your own pace"}</b>;
}

export function Prompt({scope,id,index,count,stem,options,preview,subject,pace}:{
  scope:string;id:string;index:number;count:number;stem:string;options:string[];preview?:string;subject:string;pace?:number;
}){
  const [show,setShow]=useState(!!preview);
  const [choice,setChoice]=useState<number|null>(null);
  const [pending,transition]=useTransition();
  const elapsed=useRef(0);
  const started=useRef(0);
  useEffect(()=>{
    if(show) return;
    const track=()=>{
      if(started.current) elapsed.current+=performance.now()-started.current;
      started.current=document.hidden?0:performance.now();
    };
    track();document.addEventListener("visibilitychange",track);
    return ()=>{document.removeEventListener("visibilitychange",track);started.current=0;};
  },[show]);
  function submit(){
    if(pending || choice===null) return;
    const data=new FormData();
    const seconds=(elapsed.current+(started.current?performance.now()-started.current:0))/1000;
    Object.entries({id,scope,seconds,cursor:index,intent:"answer",choice}).forEach(([k,v])=>data.set(k,String(v)));
    transition(()=>answerDiscovery(data));
  }
  return <section className="discovery-card discovery-question" data-brain={scope==="general"}>
    <div className="discovery-row"><strong>{subject}</strong><span>{index+1} of {count}</span></div>
    <progress aria-label="Answered" value={index} max={count}/>
    {show ? <>
      <h2>{index===0?"Remember this row. You’ll need it twice.":"Study these digits. You’ll reverse their order."}</h2>
      <p className="discovery-preview">{preview}</p>
      <button type="button" className="tp-btn" onClick={()=>setShow(false)}>Hide and continue</button>
    </> : <>
      {!!pace && <Pace limit={pace}/>}
      <h2>{stem}</h2>
      <div className="discovery-answers">
        {options.map((option,i)=><button key={i} type="button" disabled={pending} aria-pressed={choice===i} onClick={()=>setChoice(i)}>
          <b>{String.fromCharCode(65+i)}</b><span>{option}</span>
        </button>)}
      </div>
      <div className="discovery-actions">
        <button type="button" disabled={pending || choice===null} className="tp-btn" onClick={submit}>
          {pending?"Saving…":index===count-1?"Finish and see results":"Save and continue"}</button>
      </div>
    </>}
    <div className="discovery-row"><p>{index} {index===1?"answer":"answers"} saved</p>{!pending && <Link href={"/app/assessment?dream="+encodeURIComponent(scope)}>Pause assessment</Link>}</div>
  </section>;
}
