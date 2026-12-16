"use client";
import { standardBundles, type BillingMonths } from "@/shared/training-wallet";
export const money = (rupees: number) => "₹" + rupees.toLocaleString("en-IN");
export function BillingSwitch({
  value,
  change,
}: {
  value: BillingMonths;
  change: (months: BillingMonths) => void;
}) {
  return (
    <div className="membership-period" role="group" aria-label="Billing period">
      {([1, 12] as const).map((months) => (
        <button
          type="button"
          key={months}
          aria-pressed={value === months}
          onClick={() => change(months)}
        >
          {months === 1 ? "Monthly" : "Annually · Save 17%"}
        </button>
      ))}
    </div>
  );
}
export function BundleChoice({
  credits,
  change,
}: {
  credits: number;
  change: (credits: number) => void;
}) {
  return (
    <label className="membership-bundle">
      Monthly credits
      <select
        value={credits}
        onChange={(event) => change(Number(event.target.value))}
      >
        {standardBundles.map((bundle) => (
          <option key={bundle.credits} value={bundle.credits}>
            {bundle.credits.toLocaleString("en-IN")} credits / month
          </option>
        ))}
      </select>
    </label>
  );
}
export function MembershipPrice({
  total,
  months,
  monthly,
}: {
  total: number;
  months: BillingMonths;
  monthly: number;
}) {
  return (
    <div>
      <p className="wallet-price">
        {money(Math.ceil(total / months))} <small>/ month</small>
      </p>
      <small>
        {months === 12
          ? money(total) +
            " billed annually · Save " +
            money(monthly * 12 - total)
          : "Billed monthly"}{" "}
        · GST included
      </small>
    </div>
  );
}
