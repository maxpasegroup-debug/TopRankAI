"use client";

import type { ReactNode } from "react";
import { membershipQuote, standardBundles, trainingPlans, type BillingMonths, type TrainingPlan } from "@/shared/training-wallet";
import { Icon } from "../Icon";
import { MembershipArt } from "./MembershipArt";
import { PlanBenefits } from "./PlanBenefits";

export const money = (rupees: number) => "₹" + rupees.toLocaleString("en-IN");

export function CurrentPro({ months, endLabel, expiry, scheduled, disabled, onSwitch }: {
  months: BillingMonths;
  endLabel: string;
  expiry?: string;
  scheduled?: { months: BillingMonths; switchDate?: string };
  disabled: boolean;
  onSwitch: (months: BillingMonths) => void;
}) {
  const next = months === 1 ? 12 : 1;
  const quote = membershipQuote("PRO_MONTHLY", undefined, next);
  return (
    <article className="current-pro" id="pro-benefits" aria-label="Current Pro plan">
      <div className="current-pro-body">
        <MembershipArt pro />
        <h2>Pro <span>{months === 12 ? "Annual" : "Monthly"}</span></h2>
        <strong>{quote.credits} credits per month</strong>
        <p>{endLabel} {expiry}</p>
      </div>
      <div className="current-pro-renewal">
        {scheduled ? (
          <strong>{scheduled.months === 12 ? "Annual" : "Monthly"} billing starts on {scheduled.switchDate}</strong>
        ) : (
          <>
            <span>{money(quote.rupees)}{next === 12 ? "/year" : "/month"}
              {next === 12 && <strong>Save {money(quote.monthlyPrice * 12 - quote.rupees)}</strong>}
            </span>
            <button type="button" disabled={disabled} onClick={() => onSwitch(next)}>
              Switch to {next === 12 ? "annual" : "monthly"}
            </button>
          </>
        )}
      </div>
    </article>
  );
}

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
  changing?: boolean;
  children: ReactNode;
};

export function MembershipCard({ plan, quote, changeCredits, audioPublished, active, changing, children }: CardProps) {
  const pro = plan === "PRO_MONTHLY";
  const { credits, months, rupees, monthlyPrice } = quote;
  return (
    <article className="membership-card" data-plan={plan} id={pro ? "pro-benefits" : undefined}>
      <div className="membership-heading">
        <MembershipArt pro={pro} />
        <div className="membership-name">
          <h3>{trainingPlans[plan].name}</h3>
          {active && <span>{changing ? "At renewal" : "Current plan"}</span>}
        </div>
        <div className="membership-pricing">
          <div className="membership-rate">{money(Math.ceil(rupees / months))} <small>/ month</small></div>
          <div className="membership-bill">
            {months === 12 ? money(rupees) + "/year · Save " + money(monthlyPrice * 12 - rupees) : "Billed monthly"} · GST included
          </div>
        </div>
        {changeCredits ? (
          <div className="bundle-picker">
            <select aria-label="Standard monthly credits" value={credits} onChange={e => changeCredits(Number(e.target.value))}>
              {standardBundles.map(bundle => (
                <option key={bundle.credits} value={bundle.credits}>
                  {bundle.credits.toLocaleString("en-IN")} credits / month
                </option>
              ))}
            </select>
            <span aria-hidden="true"><Icon name="chevron-down" size={21} /></span>
          </div>
        ) : <strong>{credits.toLocaleString("en-IN")} credits / month</strong>}
        {children}
      </div>
      <div className="membership-includes">{pro ? "Everything in Standard, plus" : "Included in Standard"}</div>
      <PlanBenefits plan={plan} active={active} audioPublished={audioPublished} />
    </article>
  );
}
