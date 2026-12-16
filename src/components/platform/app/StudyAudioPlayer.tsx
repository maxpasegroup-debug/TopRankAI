"use client";
import { AudioPlayer } from "@/components/platform/AudioPlayer";
import { useRef, useState } from "react";
export function StudyAudioPlayer({id,title,position,completed}:{id:string;title:string;position:number;completed:boolean}) {
  const [finished,setFinished]=useState(completed);
  const [failed,setFailed]=useState(false);
  const last=useRef(position);
  const played=useRef(false);
  const queue=useRef(Promise.resolve());
  function save(seconds:number,ended=false) {
    if (!played.current || !Number.isFinite(seconds)) return;
    last.current=Math.floor(seconds);
    const body=JSON.stringify({seconds:last.current,ended});
    queue.current=queue.current.then(async()=>{
      const response=await fetch("/api/brain/audio/"+encodeURIComponent(id)+"/progress",{method:"POST",body,headers:{"Content-Type":"application/json"},keepalive:true});
      if (!response.ok) throw Error();
      setFailed(false);
      if(ended) setFinished(true);
    }).catch(()=>setFailed(true));
  }
  return <div>{finished && <small>Completed</small>}<AudioPlayer label={title} preload="none" src={"/api/brain/audio/"+encodeURIComponent(id)}
    onLoadedMetadata={e=>{if(position>0 && position<e.currentTarget.duration) e.currentTarget.currentTime=position;}}
    onPlay={()=>{played.current=true;}}
    onTimeUpdate={e=>{if(!e.currentTarget.paused && Math.abs(e.currentTarget.currentTime-last.current)>=20) save(e.currentTarget.currentTime);}}
    onPause={e=>{if(!e.currentTarget.ended) save(e.currentTarget.currentTime);}}
    onEnded={e=>save(e.currentTarget.currentTime,true)}/>
    {failed && <small role="status">Your listening position couldn’t be saved. Check your connection.</small>}</div>;
}
