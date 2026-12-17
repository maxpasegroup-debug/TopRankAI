"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { EvaCompanion } from "@/components/eva/eva-companion";
import { Icon } from "../Icon";
import { toast } from "../AppToaster";
import { prepareDailyExam, requestScheduledPaper } from "@/server/actions/platform";
import type { Session } from "@/server/platform/studio-training";

export function PrepareExamButton({
  code,
  slot = 0,
  purchase,
  label = "Prepare today's paper",
  className = "tp-btn tp-btn-lg",
  icon = "play",
}: {
  code: string;
  slot?: number;
  purchase?: Session["purchase"];
  label?: string;
  className?: string;
  icon?: "play" | "spark" | "refresh";
}) {
  const router = useRouter();
  const [creditNotice,setCreditNotice]=useState("");
  function showError(message:string,id:ReturnType<typeof toast.loading>){
    if(message.includes("AI Wallet")){
      toast.dismiss(id);
      setCreditNotice(message);
    } else toast.error(message,{id});
  }
  const [pending, startTransition] = useTransition();

  function prepare() {
    setCreditNotice("");
    const toastId = toast.loading("Preparing today's paper…");
    startTransition(async () => {
      if (purchase) {
        const result = await requestScheduledPaper(code, purchase.slot, purchase.day, purchase.key, purchase.cost, !!purchase.reviewed);
        if (!result.ok) showError(result.message, toastId);
        else toast.success(purchase.reviewed?"Your reviewed questions are ready. Open the paper at your scheduled time.":"Please allow about 10 minutes for EVA to prepare your exam. We’ll let you know when it’s ready.", { id: toastId });
        router.refresh();
        return;
      }
      const result = await prepareDailyExam(code, slot);
      if (!result.ok) {
        if ("paywall" in result && result.paywall) {
          toast.dismiss(toastId);
          router.push("/app/subscriptions");
          return;
        }
        showError(result.message, toastId);
        return;
      }
      toast.success("Today's paper is ready.", { id: toastId });
      router.push(`/app/daily/${result.data.id}`);
    });
  }

  return (
    <div className="tp-stack tp-gap-8">
      {creditNotice && <p role="alert">{creditNotice} <a className="tp-btn tp-btn-soft" href="/app/subscriptions">Open AI Wallet</a></p>}
      {pending && <div className="tp-row tp-gap-8" role="status"><EvaCompanion compact context={{ phase: "preparing" }} />{purchase?.reviewed ? "Checking your paper…" : purchase ? "EVA is preparing your exam. Please allow about 10 minutes." : "Opening your paper…"}</div>}
      <button type="button" className={className} onClick={prepare} disabled={pending}>
        {pending ? "Preparing…" : label} {pending ? null : <Icon name={icon} size={16} />}
      </button>
    </div>
  );
}
