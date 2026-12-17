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

export function Interview({scope,values,start,done,back}:{
  scope:string;values:Answers;start:number;done:string;back:string;
}) {
  const router=useRouter();
  const [answers,setAnswers]=useState(values);
  const [position,setPosition]=useState(start);
  const [pending,transition]=useTransition();
  const [error,setError]=useState(false);
  const questions=scope==="general"?interview:checkIn.filter(q=>q[0]!=="score" || answers.attempt!=="First attempt");
  const index=Math.min(position,questions.length-1);
  const [field,prompt,...options]=questions[index];
  const last=index===questions.length-1;
  function save(answer:string,move:"next"|"finish"|"pause"){
    const finish=move==="finish" || (move==="next" && last);
    const next=move==="pause"?index:index+1;
    setError(false);
    transition(async()=>{
      try{
        await saveInterview({scope,field,answer,finish,position:next});
        setAnswers(prev=>({...prev,[field]:answer,...(field==="attempt" && answer==="First attempt"?{score:""}:{})}));
        if(finish || move==="pause"){router.push(finish?done:back);return;}
        setPosition(next);
      } catch {setError(true);}
    });
  }
  return <section className="discovery-card discovery-talk">
    <div className="discovery-eva"><EVA compact state={pending?"thinking":"curious"}/><span>EVA · {scope==="general"?"Getting to know you":"Your exam check-in"}</span></div>
    <h2 aria-live="polite">{prompt}</h2>
    <div className="discovery-answers" key={field}>
      {options.map(option=><button type="button" key={option} disabled={pending} aria-pressed={answers[field]===option} onClick={()=>save(option,"next")}>{option}</button>)}
    </div>
    <p>Optional · Tap an answer to save it. Skip to leave this blank or remove an earlier answer.</p>
    {error && <p role="alert">I couldn’t save your choice. Please try again.</p>}
    <div className="discovery-actions">
      {index>0 && <button type="button" disabled={pending} onClick={()=>setPosition(index-1)}>Back</button>}
      <button type="button" disabled={pending} onClick={()=>save("","next")}>Skip</button>
      <button type="button" disabled={pending} onClick={()=>save(answers[field]??"","pause")}>Pause</button>
      <button type="button" className="tp-btn" disabled={pending} onClick={()=>save(answers[field]??"","finish")}>Finish for now</button>
    </div>
  </section>;
}

export function Prompt({scope,id,index,count,stem,options,preview,subject}:{
  scope:string;id:string;index:number;count:number;stem:string;options:string[];preview?:string;subject:string;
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
  function submit(skip:boolean){
    if(pending || (choice===null && !skip)) return;
    const data=new FormData();
    const seconds=(elapsed.current+(started.current?performance.now()-started.current:0))/1000;
    Object.entries({id,scope,seconds,cursor:index,intent:skip?"skip":"answer",choice:choice??-1}).forEach(([k,v])=>data.set(k,String(v)));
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
      <h2>{stem}</h2>
      <div className="discovery-answers">
        {options.map((option,i)=><button key={i} type="button" disabled={pending} aria-pressed={choice===i} onClick={()=>setChoice(i)}>
          <b>{String.fromCharCode(65+i)}</b><span>{option}</span>
        </button>)}
      </div>
      <div className="discovery-actions">
        <button type="button" disabled={pending} onClick={()=>submit(true)}>Leave unanswered</button>
        <button type="button" disabled={pending || choice===null} className="tp-btn" onClick={()=>submit(false)}>
          {pending?"Saving…":index===count-1?"Finish and see results":"Save and continue"}</button>
      </div>
    </>}
    <div className="discovery-row"><p>{index} {index===1?"answer":"answers"} saved</p>{!pending && <Link href={"/app/assessment?dream="+encodeURIComponent(scope)}>Pause assessment</Link>}</div>
  </section>;
}
