"use client";

import { PREPARATION_MS } from "@/shared/daily-workload";
import { useEffect, useState } from "react";
import { EvaPortrait } from "@/components/eva/eva-companion";

const estimateMs = PREPARATION_MS;
const messageMs = 4_800;
const letterMs = 42;

function messagesFor(minutes:number|null, overdue:boolean) {
  if (overdue) return [
    "I’m taking a little longer than expected.",
    "I’m still working on your paper.",
    "You can leave this page. I’ll let you know when it’s ready.",
  ];
  return [
    minutes===null ? "I’m preparing your paper." : "About "+minutes+(minutes===1 ? " minute" : " minutes")+" left.",
    "I’m putting your questions together.",
    "I’m taking time to check the answers.",
    "I’m here with you. I’ll let you know when it’s ready.",
  ];
}

export function PaperPreparationStatus({startedAt,serverNow}:{startedAt?:number;serverNow:number}) {
  const age=startedAt===undefined ? 0 : Math.max(0,serverNow-startedAt);
  const [elapsed,setElapsed]=useState(age);
  const [reduced,setReduced]=useState(true);
  const overdue=startedAt!==undefined && elapsed>=estimateMs;
  const minutes=startedAt===undefined ? null : Math.max(1,Math.ceil((estimateMs-elapsed)/60_000));
  const lines=messagesFor(minutes,overdue);
  const phase=overdue ? elapsed-estimateMs : elapsed;
  const line=lines[Math.floor(phase/messageMs)%lines.length];
  const typed=reduced ? line : line.slice(0,1+Math.floor(phase%messageMs/letterMs));
  useEffect(()=>{
    const start=Date.now()-age;
    const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer:ReturnType<typeof setTimeout>;
    function tick() {
      clearTimeout(timer);
      if (document.hidden) return;
      const ms=Math.max(0,Date.now()-start);
      const position=(startedAt!==undefined && ms>=estimateMs ? ms-estimateMs : ms)%messageMs;
      setReduced(motion.matches);
      setElapsed(ms);
      const typing=!motion.matches && position<2_600;
      timer=setTimeout(tick,Math.min(typing ? letterMs : messageMs-position,60_000-ms%60_000));
    }
    tick();
    document.addEventListener("visibilitychange",tick);
    motion.addEventListener("change",tick);
    return ()=>{
      clearTimeout(timer);
      document.removeEventListener("visibilitychange",tick);
      motion.removeEventListener("change",tick);
    };
  },[age,startedAt]);
  const status=overdue ? "Your paper is taking longer than expected. We’ll let you know when it’s ready."
    : minutes===null ? "Preparing your paper." : "Preparing your paper. About "+minutes+(minutes===1 ? " minute" : " minutes")+" left.";
  return <div className="world-status eva-preparing">
    <span className="eva-preparing-announcement" role="status">{status}</span>
    <span className="eva-preparing-traveller" aria-hidden="true">
      <EvaPortrait decorative mood={overdue ? "concerned" : "thinking"}/>
      <span className="eva-preparing-message">
        <span className="eva-preparing-title">Preparing your paper</span>
        <span className="eva-preparing-line">{typed}</span>
      </span>
    </span>
  </div>;
}
