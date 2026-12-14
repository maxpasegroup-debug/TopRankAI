"use client";



import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Icon } from "../Icon";
import { toast } from "../AppToaster";
import { beginDailyExam } from "@/server/actions/platform";

export function StartExamButton({ dailyExamId, paid, prepaid, cost }: { dailyExamId: string; paid: boolean; prepaid: boolean; cost: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function start() {
    if (!paid && !prepaid) { router.push("/app/intro"); return; }
    const toastId = toast.loading("Opening the paper…");
    startTransition(async () => {
      const result = await beginDailyExam(dailyExamId);
      if (!result.ok) {
        if ("paywall" in result && result.paywall) {
          toast.dismiss(toastId);
          router.push("/app?plans=required");
          return;
        }
        toast.error(result.message, { id: toastId });
        return;
      }
      toast.success("Paper started. Good luck.", { id: toastId });
      router.refresh();
    });
  }

  return (
    <div className="tp-stack tp-gap-8">
      <button type="button" className="tp-btn tp-btn-lg" onClick={start} disabled={pending}>
        {pending ? "Starting…" : prepaid ? "Start paper" : paid ? "Start paper · "+cost+" credits" : "Open free introductory mock"} {pending ? null : <Icon name="play" size={15} />}
      </button>
    </div>
  );
}
