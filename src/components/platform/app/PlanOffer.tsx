"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { BillingSwitch, MembershipCard } from "./MembershipOptions";
import { trainingPlans, membershipQuote, type TrainingPlan, type BillingMonths } from "@/shared/training-wallet";
import { dismissWelcomePlans } from "@/server/actions/welcome-plans";

export function PlanChoices({ onChoose, audioPublished }: { onChoose?: () => void; audioPublished: boolean }) {
  const [months, setMonths] = useState<BillingMonths>(1);
  const [credits, setCredits] = useState<number>(trainingPlans.STANDARD_MONTHLY.credits);
  return (
    <>
      <BillingSwitch value={months} change={setMonths} />
      <div className="membership-grid">
        {(Object.keys(trainingPlans) as TrainingPlan[]).map(code => {
          const standard = code === "STANDARD_MONTHLY";
          const quote = membershipQuote(code, standard ? credits : trainingPlans[code].credits, months);
          return (
            <MembershipCard key={code} plan={code} quote={quote} changeCredits={standard ? setCredits : undefined} audioPublished={audioPublished}>
              <Link className="membership-action" href={`/app/subscriptions?plan=${code}&credits=${quote.credits}&months=${months}`} onClick={onChoose}>
                Review {trainingPlans[code].name}
              </Link>
            </MembershipCard>
          );
        })}
      </div>
    </>
  );
}

export function WelcomePlans({ audioPublished }: { audioPublished: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} className="tp-plans-dialog" aria-labelledby="welcome-plan-title" onClose={() => { void dismissWelcomePlans(); }}>
      <div className="tp-row-between tp-gap-12">
        <h2 id="welcome-plan-title">Choose your plan</h2>
        <button autoFocus className="tp-btn tp-btn-ghost" onClick={() => dialog.current?.close()}>Close</button>
      </div>
      <PlanChoices audioPublished={audioPublished} onChoose={() => dialog.current?.close()} />
      <button className="tp-btn tp-btn-ghost" onClick={() => dialog.current?.close()}>Continue to My World</button>
    </dialog>
  );
}
