"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
export function ScheduleRefresh({opensAt,watch}: {opensAt:number;watch:boolean}) {
  const router=useRouter();
  useEffect(()=>{
    if(!watch) return;
    const refresh=()=>{if(document.visibilityState==="visible") router.refresh();};
    let timer:ReturnType<typeof setTimeout>;
    const tick=()=>{refresh(); timer=setTimeout(tick,12000);};
    timer=setTimeout(tick,Math.max(12000,Math.min(86400000,opensAt-300000-Date.now())));
    document.addEventListener("visibilitychange",refresh);
    return ()=>{clearTimeout(timer);document.removeEventListener("visibilitychange",refresh);};
  },[opensAt,watch,router]);
  return null;
}
