"use client";
import { AudioPlayer } from "@/components/platform/AudioPlayer";
import { useLayoutEffect, useRef, useState, useTransition } from "react";
import { EvaPortrait } from "@/components/eva/eva-companion";
import { WorkspaceTour } from "./WorkspaceTour";
import "./workspace-tour.css";

export function WorkspaceGuide({onFinishAction}:{onFinishAction:()=>void|Promise<void>}) {
  const [mode,setMode]=useState<"choose"|"audio"|"tour">("choose");
  const [pending,start]=useTransition(),[error,setError]=useState("");
  const ref=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{const el=ref.current;if(!el)return;el.showModal();return ()=>el.close();},[mode]);
  function finish(){start(async()=>{try{await onFinishAction();}catch{setError("Couldn’t close the guide. Please try again.");}});}
  if(mode==="tour")return <WorkspaceTour onFinishAction={onFinishAction}/>;
  return <dialog ref={ref} className="workspace-guide" aria-labelledby="guide-welcome" onCancel={e=>{e.preventDefault();finish();}}>
    <div className="guide-welcome-head"><EvaPortrait decorative mood="encouraging"/><strong>EVA</strong>
      <button type="button" className="tp-btn tp-btn-ghost" disabled={pending} onClick={finish}>Close</button></div>
    <h2 id="guide-welcome">{mode==="audio"?"Listen to the introduction":"How would you like to explore TopRank?"}</h2>
    {mode==="choose"?<div className="guide-welcome-options"><button type="button" className="tp-btn" onClick={()=>setMode("tour")}>Take the guided tour</button>
      <button type="button" className="tp-btn tp-btn-ghost" onClick={()=>setMode("audio")}>Listen to the introduction</button></div>:
      <><AudioPlayer autoPlay preload="metadata" src="/audio/toprank-introduction.mp3?v=4de9b0f8" label="TopRank audio introduction" onError={()=>setError("The audio couldn’t load. You can still take the guided tour.")}/>
      <button type="button" className="tp-btn" onClick={()=>setMode("tour")}>Take the guided tour</button></>}
    {error && <p role="alert">{error}</p>}
  </dialog>;
}
