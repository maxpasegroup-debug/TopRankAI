"use client";

import { useState, useTransition } from "react";
import { Icon } from "../Icon";
import { confirmAction, toast } from "../AppToaster";
import { requestStudyPlan } from "@/server/actions/platform";
import type { StudyPlanSuggestion } from "@/server/ai/tasks";

export function PlanGenerator({ code }: { code: string }) {
  const [pending, startTransition] = useTransition();
  const [plan, setPlan] = useState<StudyPlanSuggestion | null>(null);

  async function generate() {
    if(!await confirmAction({title:'Generate a study plan?',description:'A study plan from EVA costs 1 credit. You can always view basic suggestions for free.',confirmLabel:'Create plan · 1 credit'}))return;
    const toastId = toast.loading("Building a study plan…");
    startTransition(async () => {
      const result = await requestStudyPlan(code, "plan/1/"+crypto.randomUUID());
      if (!result.ok) {
        toast.error(result.message, { id: toastId });
        return;
      }
      setPlan(result.data.plan);
      toast.success("Study plan ready.", { id: toastId });
    });
  }

  return (
    <div>
      <button type="button" className="tp-btn tp-btn-soft tp-btn-sm" onClick={generate} disabled={pending}>
        {pending ? "Building a plan…" : "Suggest a study plan"} {pending ? null : <Icon name="spark" size={14} />}
      </button>

      {plan ? (
        <div className="tp-stack tp-gap-12 tp-mt-16">
          <div className="tp-note">
            <div style={{ marginBottom: 6 }}>
              <strong>{plan.focus}</strong>
            </div>
            <p>{plan.rationale}</p>
          </div>
          {plan.tasks.map((task, index) => (
            <div className="tp-goal" key={`${task.title}-${index}`}>
              <span className="tp-goal-check"><Icon name={task.kind === "REVISE" ? "refresh" : task.kind === "PRACTICE" ? "target" : "book"} /></span>
              <div className="tp-grow">
                <div className="tp-goal-title">{task.title}</div>
                <div className="tp-goal-meta">{task.kind.toLowerCase()} · {task.minutes} minutes</div>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
