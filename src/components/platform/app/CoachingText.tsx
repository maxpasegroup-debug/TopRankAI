"use client";

import { useEffect, useState } from "react";
import { personaliseCoaching } from "@/server/actions/discovery";

export function CoachingText({scope,fingerprint,fallback}:{scope:string;fingerprint:string;fallback:string}) {
  const [message,setMessage]=useState<string|null|undefined>();
  useEffect(()=>{
    let active=true;
    void personaliseCoaching(scope,fingerprint).then(value=>{
      if(active) setMessage(value);
    }).catch(()=>{ if(active) setMessage(null); });
    return ()=>{active=false;};
  },[scope,fingerprint]);
  return <span aria-live="polite">{message ? <><strong>EVA AI · </strong>{message}</> : fallback}</span>;
}
