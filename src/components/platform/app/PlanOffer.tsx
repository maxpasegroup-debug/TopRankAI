"use client";

import { CreditCosts } from "./CreditCosts";
import { PlanBenefits } from "./PlanBenefits";
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { BillingSwitch, BundleChoice, MembershipPrice } from "./MembershipOptions";
import { trainingPlans, membershipQuote, isTrainingPlan, type BillingMonths } from "@/shared/training-wallet";
import { dismissWelcomePlans } from "@/server/actions/welcome-plans";

export function PlanChoices({ onChoose, audioPublished }: { onChoose?: () => void; audioPublished: boolean }) {
  const [months, setMonths] = useState<BillingMonths>(1);
  const [credits, setCredits] = useState(100);
  return <><BillingSwitch value={months} change={setMonths} /><div className="tp-plan-choice-grid">{Object.entries(trainingPlans).map(([code, plan]) => {
    if (!isTrainingPlan(code)) return null;
    const quote = membershipQuote(code, code === "STANDARD_MONTHLY" ? credits : plan.credits, months);
    return (
    <article className="plan-offer tp-plan-card tp-card tp-card-pad tp-stack tp-gap-12" data-plan={code} key={code}>
      <h3>{plan.name}</h3>
      <MembershipPrice months={months} total={quote.rupees} monthly={quote.monthlyPrice} />
      {code === "STANDARD_MONTHLY" ? <BundleChoice credits={credits} change={setCredits} /> : <p>{plan.credits} credits each month</p>}
      <PlanBenefits plan={code} audioPublished={audioPublished} />
      <Link className="tp-btn" href={`/app/subscriptions?plan=${code}&credits=${quote.credits}&months=${months}`} onClick={onChoose}>Review {plan.name}</Link>
    </article>
  );})}</div></>;
}

export function WelcomePlans({ audioPublished }: { audioPublished: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog ref={dialog} className="tp-plans-dialog" aria-labelledby="welcome-plan-title" onClose={() => { void dismissWelcomePlans(); }}>
    <div className="tp-row-between tp-gap-12">
      <strong>Membership</strong>
      <button autoFocus className="tp-btn tp-btn-ghost" onClick={() => dialog.current?.close()}>Close</button>
    </div>
    <h2 id="welcome-plan-title">Choose your training plan</h2>
    <p>Get daily exams, personalised feedback and revision with EVA.</p>
    <PlanChoices audioPublished={audioPublished} onChoose={() => dialog.current?.close()} />
    <CreditCosts />
    <button className="tp-btn tp-btn-ghost" onClick={() => dialog.current?.close()}>Continue to My World</button>
  </dialog>;
}
