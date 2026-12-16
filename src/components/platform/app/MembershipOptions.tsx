"use client";

import type { ReactNode } from "react";
import { standardBundles, trainingPlans, type BillingMonths, type TrainingPlan } from "@/shared/training-wallet";
import { MembershipArt } from "./MembershipArt";
import { PlanBenefits } from "./PlanBenefits";

export const money = (rupees: number) => "₹" + rupees.toLocaleString("en-IN");

export function BillingSwitch({ value, change }: {
  value: BillingMonths;
  change: (months: BillingMonths) => void;
}) {
  return (
    <div className="membership-period" role="group" aria-label="Billing period">
      {([1, 12] as const).map((months) => (
        <button type="button" key={months} aria-pressed={value === months} onClick={() => change(months)}>
          {months === 1 ? "Monthly" : <>Annually <span>Save 17%</span></>}
        </button>
      ))}
    </div>
  );
}

type CardProps = {
  plan: TrainingPlan;
  quote: { credits: number; months: BillingMonths; rupees: number; monthlyPrice: number };
  changeCredits?: (credits: number) => void;
  audioPublished: boolean;
  active?: boolean;
  children: ReactNode;
};

export function MembershipCard({ plan, quote, changeCredits, audioPublished, active, children }: CardProps) {
  const pro = plan === "PRO_MONTHLY";
  const { credits, months, rupees, monthlyPrice } = quote;
  return (
    <article className="membership-card" data-plan={plan} id={pro ? "pro-benefits" : undefined}>
      <div className="membership-heading">
        <MembershipArt pro={pro} />
        <div className="membership-name">
          <h3>{trainingPlans[plan].name}</h3>
          {active && <span>Current plan</span>}
        </div>
        <div className="membership-pricing">
          <div className="membership-rate">{money(Math.ceil(rupees / months))} <small>/ month</small></div>
          <div className="membership-bill">
            {months === 12 ? money(rupees) + "/year · Save " + money(monthlyPrice * 12 - rupees) : "Billed monthly"} · GST included
          </div>
        </div>
        {changeCredits ? (
          <select aria-label="Standard monthly credits" value={credits} onChange={e => changeCredits(Number(e.target.value))}>
            {standardBundles.map(bundle => (
              <option key={bundle.credits} value={bundle.credits}>
                {bundle.credits.toLocaleString("en-IN")} credits / month
              </option>
            ))}
          </select>
        ) : <strong>{credits.toLocaleString("en-IN")} credits / month</strong>}
        {children}
      </div>
      <div className="membership-includes">{pro ? "Everything in Standard, plus" : "Included in Standard"}</div>
      <PlanBenefits plan={plan} active={active} audioPublished={audioPublished} />
    </article>
  );
}
