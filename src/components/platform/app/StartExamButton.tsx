"use client";



import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "../Icon";
import { toast } from "../AppToaster";
import { beginDailyExam } from "@/server/actions/platform";

export function StartExamButton({ dailyExamId, prepaid, cost }: { dailyExamId: string; prepaid: boolean; cost: number }) {
  const router = useRouter();
  const [creditNotice,setCreditNotice]=useState("");
  function showError(message:string,id:ReturnType<typeof toast.loading>){
    if(message.includes("AI Wallet")){
      toast.dismiss(id);
      setCreditNotice(message);
    } else toast.error(message,{id});
  }
  const [pending, startTransition] = useTransition();

  function start() {
    setCreditNotice("");
    const toastId = toast.loading("Opening the paper…");
    startTransition(async () => {
      const result = await beginDailyExam(dailyExamId,cost);
      if (!result.ok) {
        if ("paywall" in result && result.paywall) {
          toast.dismiss(toastId);
          router.push("/app/subscriptions");
          return;
        }
        showError(result.message, toastId);
        return;
      }
      toast.success("Paper started. Good luck.", { id: toastId });
      router.refresh();
    });
  }

  return (
    <div className="tp-stack tp-gap-8">
      {creditNotice && <p role="alert">{creditNotice} <a className="tp-btn tp-btn-soft" href="/app/subscriptions">Open AI Wallet</a></p>}
      <button type="button" className="tp-btn tp-btn-lg" onClick={start} disabled={pending}>
        {pending ? "Starting…" : prepaid ? "Start paper" : "Start paper · "+cost+" credits"} {pending ? null : <Icon name="play" size={15} />}
      </button>
    </div>
  );
}
