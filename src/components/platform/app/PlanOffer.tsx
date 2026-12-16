"use client";

import { CreditCosts } from "./CreditCosts";
import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import { trainingPlans } from "@/shared/training-wallet";
import { dismissWelcomePlans } from "@/server/actions/welcome-plans";

export function PlanChoices({ onChoose }: { onChoose?: () => void }) {
  return <div className="tp-plan-choice-grid">{Object.entries(trainingPlans).map(([code, plan]) => (
    <article className="plan-offer tp-plan-card tp-card tp-card-pad tp-stack tp-gap-12" data-plan={code} key={code}>
      <h3>{plan.name}</h3>
      <strong>₹{plan.rupees.toLocaleString("en-IN")} / month</strong>
      <p>{plan.credits} credits each month</p>
      <ul>{plan.points.map(point => <li key={point}>{point}</li>)}</ul>
      <Link className="tp-btn" href={`/app/subscriptions?plan=${code}`} onClick={onChoose}>Review {plan.name}</Link>
    </article>
  ))}</div>;
}

export function WelcomePlans() {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog ref={dialog} className="tp-plans-dialog" aria-labelledby="welcome-plan-title" onClose={() => { void dismissWelcomePlans(); }}>
    <div className="tp-row-between tp-gap-12">
      <strong>Membership</strong>
      <button autoFocus className="tp-btn tp-btn-ghost" onClick={() => dialog.current?.close()}>Close</button>
    </div>
    <h2 id="welcome-plan-title">Choose your training plan</h2>
    <p>Get daily exams, personalised feedback and revision with EVA.</p>
    <PlanChoices onChoose={() => dialog.current?.close()} />
    <CreditCosts />
    <button className="tp-btn tp-btn-ghost" onClick={() => dialog.current?.close()}>Continue to My World</button>
  </dialog>;
}
