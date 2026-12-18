"use client";
import {useEffect,useRef,useState} from "react";
import {Icon} from "../Icon";

export function VoiceReply({text,language}:{text:string;language:string}){
  const [speaking,setSpeaking]=useState(false);
  const [error,setError]=useState(false);
  const active=useRef<SpeechSynthesisUtterance|null>(null);
  useEffect(()=>()=>{if(active.current) window.speechSynthesis?.cancel();},[]);
  function listen(){
    setError(false);
    if(!window.speechSynthesis || !window.SpeechSynthesisUtterance){setError(true);return;}
    if(speaking){active.current=null;window.speechSynthesis.cancel();setSpeaking(false);return;}
    const voices=window.speechSynthesis.getVoices().filter(v=>v.localService);
    const voice=voices.find(v=>v.lang===language)??voices.find(v=>v.lang.startsWith(language.slice(0,2)));
    if(!voice){setError(true);return;}
    window.speechSynthesis.cancel();
    const utterance=new SpeechSynthesisUtterance(text);
    utterance.voice=voice;utterance.lang=voice.lang;
    utterance.onend=()=>{active.current=null;setSpeaking(false)};
    utterance.onerror=e=>{setSpeaking(false);active.current=null;if(!["canceled","interrupted"].includes(e.error))setError(true)};
    active.current=utterance; setSpeaking(true); window.speechSynthesis.speak(utterance);
  }
  return <><button type="button" className="tp-btn tp-btn-ghost tp-btn-sm" onClick={listen}><Icon name="volume" size={15}/>{speaking?"Stop":"Listen"}</button>
    {error && <small role="status">No local voice available. Choose another language or use the written reply.</small>}</>;
}
