"use client";
import { EvaPortrait } from "@/components/eva/eva-companion";
import {confirmAction} from "@/components/platform/AppToaster";

import { useEffect, useRef, useState, useTransition } from "react";
import { activityPrices, dailyPaperCost } from "@/shared/activity-prices";
import { useRouter } from "next/navigation";
import {
  openRazorpayCheckout,
  cancelWalletSubscription,
  verifyWalletCheckout,
} from "@/server/actions/razorpay";
import { walletAgreementVersion } from "@/shared/wallet-purchase";
import { loadCheckout, openPaymentSheet } from "./razorpay-checkout";
import { buyTrainingDemo } from "@/server/actions/training-wallet";
import {
  packs,
  packQuote,
  trainingPlans,
  type TrainingPlan,
} from "@/shared/training-wallet";
import { Icon } from "../Icon";

type Selection =
  | { kind: "plan"; plan: TrainingPlan }
  | { kind: "pack"; counts: number[] };
type Props = {
  initialPlan?: TrainingPlan;
  paymentReturn: {
    received: boolean;
    refunded: boolean;
    closed: boolean;
    credits: number;
  } | null;
  current: string;
  expiry?: string;
  mode: "live" | "demo" | "closed";
  subscriptions: { id: string; label: string; state: string; plan: string }[];

  schedule?: {
    targetId: string;
    name: string;
    count: number;
    startMinutes: number;
  };
};
const money = (rupees: number) => "₹" + rupees.toLocaleString("en-IN");

export function TrainingWallet({
  current, expiry,
  initialPlan,
  schedule,
  mode,
  subscriptions,
  paymentReturn,
}: Props) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [pack, setPack] = useState(1);
  const [counts, setCounts] = useState([1, 0, 0]);
  const [order, setOrder] = useState<(Selection & { id: string }) | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const [agreed, setAgreed] = useState(false);
  const activeMandate = subscriptions.find((item) => item.state !== "created");
  const unpaid = subscriptions.find((item) => item.state === "created");
  const replacing =
    order?.kind === "plan" && unpaid && unpaid.plan !== order.plan
      ? unpaid
      : null;
  const hasMandate = order?.kind === "plan" && !!activeMandate;
  const upgrade = order?.kind==="plan" && order.plan==="PRO_MONTHLY" && current==="STANDARD_MONTHLY";
  const replacingRenewal = upgrade && hasMandate && activeMandate?.plan==="STANDARD_MONTHLY";
  const awaitingConfirmation =
    !!paymentReturn && !paymentReturn.received && !paymentReturn.closed;
  useEffect(() => {
    if (!awaitingConfirmation) return;
    let refreshes = 0;
    const timer = window.setInterval(() => {
      router.refresh();
      if (++refreshes >= 6) window.clearInterval(timer);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [awaitingConfirmation, router]);
  const quantities =
    pack === 3 ? counts : packs.map((_, i) => Number(i === pack));
  const quote = packQuote(quantities);
  const review =
    order?.kind === "plan"
      ? trainingPlans[order.plan]
      : order
        ? packQuote(order.counts)
        : null;
  function choose(selection: Selection) {
    if(selection.kind==="plan" && (selection.plan===current || current==="PRO_MONTHLY"))return;
    setNotice("");
    setError("");
    setAgreed(false);
    setOrder({ ...selection, id: crypto.randomUUID() });
    dialog.current?.showModal();
  }
  const initialReviewed = useRef(false);
  useEffect(() => {
    if (initialPlan && !initialReviewed.current && mode !== "closed") {
      initialReviewed.current = true;
      choose({ kind: "plan", plan: initialPlan });
    }
  }, [initialPlan, mode]);
  function confirm() {
    if (!order || busy || !agreed || (hasMandate && !replacingRenewal)) return;
    start(async () => {
      try {
        if (mode === "live") {
          const Checkout = await loadCheckout();
          if(replacingRenewal && activeMandate){const cancelled=await cancelWalletSubscription(activeMandate.id);if(!cancelled.ok){setError(cancelled.message);return;}}
          const result = await openRazorpayCheckout({
            ...order,
            agreement: walletAgreementVersion,
            replaceUnpaidId: replacing?.id,
            ...(order.kind === "plan" ? { schedule } : {}),
          });
          if (!result.ok) {
            setError(result.message);
            setOrder({ ...order, id: crypto.randomUUID() });
            router.refresh();
            return;
          }
          dialog.current?.close();
          const response = await openPaymentSheet(Checkout, result.session);
          if (!response) {
            setNotice(
              "Checkout closed. You can resume or choose another plan.",
            );
            router.refresh();
            return;
          }
          const verified = await verifyWalletCheckout({
            checkoutId: result.session.checkoutId,
            paymentId: response.razorpay_payment_id,
            signature: response.razorpay_signature,
          });
          if (!verified.ok)
            setNotice(
              "We could not verify the payment response. Check wallet history before paying again.",
            );
          router.replace(
            "/app/subscriptions?checkout=" +
              encodeURIComponent(result.session.checkoutId),
            { scroll: false },
          );
          router.refresh();
          return;
        }
        const result = await buyTrainingDemo({
          ...order,
          ...(order.kind === "plan" ? { schedule } : {}),
        });
        if (!result.ok) {
          setError(result.message);
          return;
        }
        setNotice(result.message);
        dialog.current?.close();
        router.refresh();
      } catch {
        const message =
          "Checkout could not be opened or confirmed. Check your wallet history before trying again.";
        setError(message);
        setNotice(message);
        router.refresh();
      }
    });
  }
  return (
    <>
      {paymentReturn && (
        <section className="wallet-history" role="status">
          {paymentReturn.received
            ? paymentReturn.refunded
              ? "A refund was recorded. See your wallet history for the amount."
              : `Payment confirmed. ${paymentReturn.credits} credits were added to your wallet.`
            : paymentReturn.closed
              ? "This checkout has closed. You can choose a new pack."
              : "Waiting for Razorpay to confirm your payment. This wallet will refresh automatically."}
          {awaitingConfirmation && (
            <button
              type="button"
              className="tp-btn tp-btn-ghost"
              onClick={() => router.refresh()}
            >
              Check payment status
            </button>
          )}
        </section>
      )}
      {mode === "closed" && (
        <p role="status">
          Payments are temporarily unavailable. You can keep using your current plan.
        </p>
      )}
      {subscriptions.map((item) => (
        <section className="wallet-history" key={item.id}>
          <h2>{item.label} subscription</h2>
          <p>
            {item.state === "created"
              ? "Unfinished checkout. You can continue here or choose a different plan below."
              : "Subscription status · " + item.state.replace(/_/g, " ").toLowerCase()}
          </p>
          {item.state === "created" &&
            (item.plan === "STANDARD_MONTHLY" ||
              item.plan === "PRO_MONTHLY") && (
              <button
                type="button"
                className="tp-btn tp-btn-ghost"
                disabled={busy}
                onClick={() =>
                  choose({ kind: "plan", plan: item.plan as TrainingPlan })
                }
              >
                Resume checkout
              </button>
            )}
          <button
            className="tp-btn tp-btn-ghost"
            disabled={busy}
            onClick={async () => {
              if (!(await confirmAction({title:item.state==="created"?"Close this unfinished checkout?":"Cancel automatic renewal?",description:"Your paid access continues through the current period.",confirmLabel:item.state==="created"?"Close checkout":"Cancel renewal",cancelLabel:"Keep it"})))
                return;
              start(async () => {
                const result = await cancelWalletSubscription(item.id);
                setNotice(result.message);
                router.refresh();
              });
            }}
          >
            {item.state === "created" ? "Close checkout" : "Cancel renewal"}
          </button>
        </section>
      ))}
      <div id="manage-subscription" className="wallet-offers" data-current={current || undefined}>
        {(Object.keys(trainingPlans) as TrainingPlan[]).filter(code=>current!=="PRO_MONTHLY" || code===current).map((code) => {
          const plan = trainingPlans[code];
          return (
            <article
              key={code}
              data-plan={code}
              className={
                "wallet-plan plan-offer " + (code === "PRO_MONTHLY" ? "wallet-pro" : "")
              }
            >
              <Icon
                name={code === "PRO_MONTHLY" ? "crown" : "layers"}
                size={26}
              />
              <div className="wallet-plan-title"><h2>{current==="STANDARD_MONTHLY" && code!==current?"Upgrade to Pro":plan.name}</h2>{current===code && <span className="wallet-expiry">{expiry ? "Expires "+expiry : "Current plan"}</span>}</div>
              <p className="wallet-price">
                {money(plan.rupees)} <small>/ month</small>
              </p>
              <small>Inclusive of GST</small>
              <strong className="wallet-allowance">
                {plan.credits} credits / month
              </strong>
              <ul>
                {plan.points.map((point) => (
                  <li key={point}>
                    <Icon name="check" size={15} />
                    {point}
                  </li>
                ))}
              </ul>
              {code === current ? <strong className="wallet-current">✓ Current plan</strong> : <button
                className="tp-btn"
                disabled={mode === "closed" || busy}
                onClick={() => choose({ kind: "plan", plan: code })}
              >
                {current==="STANDARD_MONTHLY"?"Review upgrade":"Choose " + plan.name}
              </button>}
            </article>
          );
        })}
        <section className="wallet-packs">
          <h2 id="top-up">Top up credits</h2>
          <p>One-time packs. Top-up credits stay in your wallet until used.</p>
          <details><summary>What can I do with my credits?</summary>
            <p>A new daily paper with 100 fresh questions costs up to {dailyPaperCost(100)} credits. A 180-question paper costs up to {dailyPaperCost(180)}. You’ll see the amount before you prepare it.</p>
            <p>An EVA reply costs {activityPrices.eva} credit and a brain game costs {activityPrices.game} credit. Your general and dream assessments are free.</p>
          </details>
          <fieldset>
            <legend className="tp-sr">Choose a credit pack</legend>
            {packs.map((item, i) => (
              <label key={item.credits}>
                <input
                  type="radio"
                  name="pack"
                  checked={pack === i}
                  onChange={() => setPack(i)}
                />
                {item.credits} credits <strong>{money(item.rupees)}</strong>
              </label>
            ))}
            <label>
              <input
                type="radio"
                name="pack"
                checked={pack === 3}
                onChange={() => setPack(3)}
              />
              Custom combination
            </label>
          </fieldset>
          {pack === 3 && (
            <div className="wallet-custom">
              {packs.map((item, i) => (
                <label key={item.credits}>
                  {item.credits}-credit packs
                  <input
                    type="number"
                    min="0"
                    max="99"
                    value={counts[i]}
                    onChange={(e) =>
                      setCounts(
                        counts.map((n, j) =>
                          j === i
                            ? Math.min(
                                99,
                                Math.max(
                                  0,
                                  Math.floor(Number(e.target.value) || 0),
                                ),
                              )
                            : n,
                        ),
                      )
                    }
                  />
                </label>
              ))}
            </div>
          )}
          <button
            className="tp-btn tp-btn-ghost"
            disabled={mode === "closed" || busy || !quote.credits || !current}
            onClick={() => choose({ kind: "pack", counts: quantities })}
          >
            {current ? `Review ${quote.credits} credits · ${money(quote.rupees)}` : "Activate a plan to add credits"}
          </button>
        </section>
      </div>
      <p role="status" className="wallet-notice">
        {notice}
      </p>
      <dialog
        ref={dialog}
        className="wallet-dialog"
        aria-labelledby="demo-review"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <span className="tp-section-label">
          {mode === "live" ? "Payment review" : "Demo checkout"}
        </span>
        <EvaPortrait decorative mood={busy ? "thinking" : "curious"} /><h2 id="demo-review">
          {order?.kind === "plan"
            ? trainingPlans[order.plan].name + " membership"
            : "Credit top-up"}
        </h2>
        {review && (
          <>
            <p>
              {order?.kind === "plan"
                ? trainingPlans[order.plan].name +
                  (mode === "live" ? " · monthly subscription" : " · one month")
                : "One-time credit top-up"}
            </p>
            <div className="wallet-total">
              <strong>{money(review.rupees)}</strong>
              <span>
                {order?.kind === "plan" ? "per month" : "one time"} ·{" "}
                {review.credits} credits
              </span>
            </div>
          </>
        )}
        <p>
          {mode === "live"
            ? order?.kind === "plan"
              ? "Authorise monthly billing for up to 12 payments. Cancel future charges from your wallet. Each paid month refreshes your monthly allowance."
              : "This is a one-time payment. Credits appear after Razorpay confirms payment."
            : order?.kind === "plan"
              ? "Your demo plan starts today. It replaces your current plan and monthly allowance. Top-ups are retained. Renew manually after one month."
              : "Credits will be added to your demo wallet."}
        </p>
        {replacing && (
          <p>
            Paying for this plan closes your unfinished {replacing.label}{" "}
            checkout.
          </p>
        )}
        {hasMandate && !replacingRenewal ? (
          <p role="status">
            You already have an authorised {activeMandate?.label} subscription.
            Manage its renewal in your wallet before starting another.
          </p>
        ) : (
          <label className="wallet-agreement">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(event) => setAgreed(event.target.checked)}
            />
            <span>
              {upgrade && <><strong>Start Pro today at {money(trainingPlans.PRO_MONTHLY.rupees)}. </strong>Pro replaces your remaining Standard allowance with 500 monthly credits. Your top-ups carry over. {replacingRenewal && "Continuing stops Standard auto-renewal before checkout. If you close checkout, your paid Standard access lasts until expiry."} </>}I agree to the{" "}
              <a href="/app/settings/terms#wallet" target="_blank" rel="noreferrer">
                payment, cancellation and refund terms
              </a>{" "}
              and the{" "}
              <a href="/app/settings/privacy" target="_blank" rel="noreferrer">
                privacy policy
              </a>
              .
              {mode === "live" &&
                order?.kind === "plan" &&
                review &&
                " I authorise " +
                  money(review.rupees) +
                  " per month for up to 12 payments."}
            </span>
          </label>
        )}
        {schedule && order?.kind === "plan" && (
          <p>
            Your {schedule.name} schedule will change to {schedule.count} papers
            per day.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="path-actions">
          {(!hasMandate || replacingRenewal) && (
            <button
              className="tp-btn"
              disabled={busy || !agreed}
              onClick={confirm}
            >
              {busy
                ? "Opening checkout…"
                : mode === "live" && review
                  ? "Pay " + money(review.rupees)
                  : "Confirm demo purchase"}
            </button>
          )}
          <button
            className="tp-btn tp-btn-ghost"
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            Cancel
          </button>
        </div>
      </dialog>
    </>
  );
}
