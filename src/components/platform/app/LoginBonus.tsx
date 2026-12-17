"use client";
import { useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import { EVA } from "@/components/eva/eva-companion";
import { acknowledgeBonus } from "@/server/actions/acknowledge-bonus";
import { loginBonus } from "@/shared/activity-prices";

function Continue() {
  const {pending}=useFormStatus();
  return <button className="tp-btn" disabled={pending}>{pending?"Opening…":"Let’s go"}</button>;
}
export function LoginBonus(){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  return <dialog ref={dialog} className="welcome-bonus" aria-labelledby="bonus-heading" onCancel={event=>{event.preventDefault();dialog.current?.querySelector("form")?.requestSubmit()}}>
    <form action={acknowledgeBonus}>
      <EVA state="encouraging" compact/>
      <span>Login bonus</span>
      <h2 id="bonus-heading">Yay! You got {loginBonus} credits</h2>
      <p>I’ve added them to your AI Wallet. Try one full paper or spend them on smaller activities. Your Basic assessment is free.</p>
      <Continue/>
    </form>
  </dialog>;
}
