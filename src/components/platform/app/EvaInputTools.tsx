"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "../Icon";

type Dictation = {
  lang:string; start():void; stop():void; abort():void;
  onresult: ((event:{results: ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;
  onerror: ((event:{error:string})=>void)|null; onend:(()=>void)|null;
};
export function EvaInputTools({onText,onFile,onError,disabled,accept,children,language}:{
  language?:string;
  children: ReactNode;
  onText:(text:string)=>void; onFile:(file:File)=>void; onError:(text:string)=>void; disabled:boolean; accept:string;
}) {
  const picker = useRef<HTMLInputElement>(null), speech = useRef<Dictation|null>(null);
  const [listening,setListening] = useState(false);
  useEffect(() => () => { if (speech.current) {speech.current.onend=null; speech.current.onresult=null; speech.current.onerror=null; speech.current.abort();} },[]);
  function dictate() {
    if (listening) {speech.current?.stop(); return;}
    const browser = window as typeof window & {SpeechRecognition?:new()=>Dictation; webkitSpeechRecognition?:new()=>Dictation};
    const Engine = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Engine) {onError("This browser doesn’t support dictation. Use the microphone on your keyboard or type your message."); return;}
    const engine = new Engine(); speech.current = engine; engine.lang = language || document.documentElement.lang || "en-IN";
    engine.onresult = event => onText(Array.from(event.results).map(row => row[0].transcript).join(" "));
    engine.onerror = event => {if (event.error !== "aborted") onError(event.error === "not-allowed" ? "Allow microphone access to dictate a message." : "Dictation stopped. You can try again or type.");};
    engine.onend = () => setListening(false);
    try {engine.start(); setListening(true);} catch {onError("The microphone is unavailable.");}
  }
  return <><input ref={picker} type="file" accept={accept} hidden onChange={e => {const file=e.target.files?.[0]; if(file)onFile(file); e.target.value="";}} />
    <button type="button" aria-label="Attach a file" title="Attach a file" disabled={disabled} onClick={() => picker.current?.click()}><Icon name="paperclip" size={18}/></button>
    {children}
    <button type="button" aria-label={listening ? "Stop dictation" : "Dictate message"} title="Dictate message" aria-pressed={listening} disabled={disabled} onClick={dictate}>{listening ? "Stop" : <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/></svg>}</button>
  </>;
}
