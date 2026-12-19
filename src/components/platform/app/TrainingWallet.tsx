"use client";
import { Icon } from "../Icon";
import { EvaPortrait } from "@/components/eva/eva-companion";
import {confirmAction} from "@/components/platform/AppToaster";

import { createPortal } from "react-dom";
import { useId, type ReactNode, useEffect, useRef, useState, useTransition } from "react";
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
  packQuote, membershipQuote, standardBundles, type BillingMonths,
  trainingPlans,
  type TrainingPlan,
} from "@/shared/training-wallet";
import { BillingSwitch, CurrentPro, MembershipCard, money } from "./MembershipOptions";

type Selection =
  | { kind: "plan"; plan: TrainingPlan; months?: BillingMonths; credits?: number; switchAt?: string }
  | { kind: "pack"; counts: number[] };
type Props = {
  summary: ReactNode;
  offer?: TrainingPlan;
  brainOffer?: boolean;
  reportOffer?: boolean;
  audioPublished: boolean;
  accountEmail?: string;
  initialPack?: number;
  initialPlan?: TrainingPlan;
  initialMonths?: BillingMonths;
  initialCredits?: number;
  currentMonths: BillingMonths;
  standardAllowance: number;
  renewalAt?: string;
  endLabel: string;
  paymentReturn: {
    scheduled?: string;
    received: boolean;
    refunded: boolean;
    closed: boolean;
    credits: number;
  } | null;
  current: string;
  expiry?: string;
  mode: "live" | "demo" | "closed";
  subscriptions: { id: string; label: string; switchDate?: string; state: string; plan: string; credits:number; months:BillingMonths }[];

  schedule?: {
    targetId: string;
    name: string;
    count: number;
    startMinutes: number;
  };
};

export function TrainingWallet({
  current, expiry, audioPublished, summary, offer, brainOffer, reportOffer,
  accountEmail, initialPack = -1, initialPlan, initialMonths = 1, initialCredits = 100, currentMonths, standardAllowance, renewalAt, endLabel,
  schedule,
  mode,
  subscriptions,
  paymentReturn,
}: Props) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [months, setMonths] = useState<BillingMonths>(initialMonths);
  const [standardCredits, setStandardCredits] = useState(initialCredits);
  const [pack, setPack] = useState(packs[initialPack] ? initialPack : 1);
  const isPro = current === "PRO_MONTHLY";
  const [counts, setCounts] = useState([1, 0, 0]);
  const [order, setOrder] = useState<(Selection & { id: string }) | null>(null);
  const [notice, setNotice] = useState("");
  const [awaitingPayment,setAwaitingPayment]=useState(false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const [agreed, setAgreed] = useState(false);
  useEffect(()=>{
    if (!awaitingPayment || current===offer) return;
    // Membership is activated by the signed payment webhook, which may arrive later.
    const timers=[3000,8000,16000,30000].map(delay=>window.setTimeout(()=>router.refresh(),delay));
    return ()=>timers.forEach(timer=>window.clearTimeout(timer));
  },[awaitingPayment,current,offer,router]);
  const activeMandate = subscriptions.find((item) => item.state !== "created");
  const unpaid = subscriptions.find((item) => item.state === "created");
  const replacing =
    order?.kind === "plan" && unpaid && (unpaid.plan !== order.plan || unpaid.credits !== (order.credits ?? trainingPlans[order.plan].credits) || unpaid.months !== (order.months ?? 1))
      ? unpaid
      : null;
  const hasMandate = order?.kind === "plan" && !!activeMandate;
  const upgrade = order?.kind==="plan" && order.plan==="PRO_MONTHLY" && current==="STANDARD_MONTHLY";
  const replacingRenewal = upgrade && hasMandate && activeMandate?.plan==="STANDARD_MONTHLY";
  const scheduled = subscriptions.find(item => item.state === "authenticated" && item.switchDate);
  const switching = order?.kind === "plan" && !!order.switchAt;
  const replaceForSwitch = switching && activeMandate?.plan === current && activeMandate?.state === "active";
  const mandateBlocked = hasMandate && !replacingRenewal && !replaceForSwitch;
  const awaitingConfirmation =
    !!paymentReturn && !paymentReturn.scheduled && !paymentReturn.received && !paymentReturn.closed;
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
      ? membershipQuote(order.plan, order.credits, order.months)
      : order
        ? packQuote(order.counts)
        : null;
  function choose(selection: Selection) {
    if (selection.kind === "plan") {
      if (scheduled || (current === "PRO_MONTHLY" && selection.plan !== current)) return;
      if (selection.plan === current) {
        const newAllowance = current === "STANDARD_MONTHLY" && selection.credits !== standardAllowance;
        if (!renewalAt || (selection.months === currentMonths && !newAllowance)) return;
        selection = { ...selection, switchAt: renewalAt };
      }
    }
    setNotice("");
    setError("");
    setAgreed(false);
    setOrder({ ...selection, id: crypto.randomUUID() });
    dialog.current?.showModal();
  }
  const initialReviewed = useRef(false);
  useEffect(() => {
    if (initialReviewed.current || mode === "closed") return;
    if (current && packs[initialPack] && !initialPlan) {
      initialReviewed.current = true;
      choose({ kind: "pack", counts: packs.map((_, i) => Number(i === initialPack)) });
    } else if (initialPlan) {
      initialReviewed.current = true;
      choose({ kind: "plan", plan: initialPlan, months: initialMonths, credits: initialPlan === "STANDARD_MONTHLY" ? initialCredits : undefined });
    }
  }, [initialPack, initialPlan, mode, initialMonths, initialCredits, current, currentMonths, standardAllowance, renewalAt, scheduled]);
  function confirm() {
    if (!order || busy || !agreed || mandateBlocked) return;
    start(async () => {
      try {
        if (mode === "live") {
          const Checkout = await loadCheckout();
          if(replacingRenewal && activeMandate){const cancelled=await cancelWalletSubscription(activeMandate.id);if(!cancelled.ok){setError(cancelled.message);return;}}
          const result = await openRazorpayCheckout({
            ...order,
            agreement: walletAgreementVersion,
            replaceUnpaidId: replacing?.id,
            replaceRenewalId: replaceForSwitch ? activeMandate?.id : undefined,
            ...(order.kind === "plan" && !switching ? { schedule } : {}),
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
          if (offer) {
            if (verified.ok) {
              setAwaitingPayment(true);
              setNotice("Payment submitted. Waiting for confirmation. Please don’t pay again.");
            }
            router.refresh();
            return;
          }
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
          ...(order.kind === "plan" && !switching ? { schedule } : {}),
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
  const reviewId = useId();
  const offerDialog = useRef<HTMLDialogElement>(null);
  const [portal, setPortal] = useState<Element | null>(null);
  useEffect(() => {
    if (offer) setPortal(document.querySelector(".tp-student-workspace") ?? document.body);
  }, [offer]);
  const reviewDialog = (
      <dialog
        ref={dialog}
        className="wallet-dialog"
        aria-labelledby={reviewId}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <span className="tp-section-label">
          {mode === "live" ? "Payment review" : "Demo checkout"}
        </span>
        <EvaPortrait decorative mood={busy ? "thinking" : "curious"} /><h2 id={reviewId}>
          {order?.kind === "plan"
            ? trainingPlans[order.plan].name + " membership"
            : "Credit top-up"}
        </h2>
        {accountEmail && <p style={{overflowWrap:"anywhere"}}>Student account · {accountEmail}</p>}
        {review && (
          <>
            <p>
              {order?.kind === "plan"
                ? trainingPlans[order.plan].name +
                  (order.months === 12 ? " · annual membership" : " · monthly membership")
                : "One-time credit top-up"}
            </p>
            <div className="wallet-total">
              <strong>{money(review.rupees)}</strong>
              <span>
                {order?.kind === "plan" ? (order.months === 12 ? "per year" : "per month") : "one time"} ·{" "}
                {review.credits} credits{order?.kind === "plan" ? " each month" : ""}
              </span>
            </div>
          </>
        )}
        <p>
          {mode === "live"
            ? order?.kind === "plan"
              ? order.months === 12 ? "Billed once a year for up to two annual payments. Your allowance refreshes each month. Cancel future renewal in your wallet." : "Authorise monthly billing for up to 12 payments. Cancel future charges from your wallet. Each paid month refreshes your monthly allowance."
              : "This is a one-time payment. Credits appear after Razorpay confirms payment."
            : order?.kind === "plan"
              ? "Your demo plan starts today. It replaces your current plan and monthly allowance. Top-ups are retained. Renew manually at expiry."
              : "Credits will be added to your demo wallet."}
        </p>
        {replacing && (
          <p>
            Paying for this plan closes your unfinished {replacing.label}{" "}
            checkout.
          </p>
        )}
        {mandateBlocked ? (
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
              {switching && mode === "live" && <><strong>New billing starts on {expiry}.</strong> Your current access and credits stay on their existing schedule until then. {replaceForSwitch && "Continuing stops your old automatic renewal before checkout. If you close checkout, you’ll need to authorise the new renewal later."} </>}
              {upgrade && <><strong>Start Pro today at {money(review?.rupees ?? 0)}. </strong>Pro replaces your remaining Standard allowance with 750 monthly credits. Your top-ups carry over. {replacingRenewal && "Continuing stops Standard auto-renewal before checkout. If you close checkout, your paid Standard access lasts until expiry."} </>}I agree to the{" "}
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
                  (order.months === 12 ? " per year for up to two payments." : " per month for up to 12 payments.")}
            </span>
          </label>
        )}
        {schedule && !switching && order?.kind === "plan" && (
          <p>
            Your {schedule.name} schedule will change to {schedule.count} papers
            per day.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="path-actions">
          {!mandateBlocked && (
            <button
              className="tp-btn"
              disabled={busy || !agreed}
              onClick={confirm}
            >
              {busy
                ? "Opening checkout…"
                : mode === "live" && review
                  ? switching ? "Authorise new billing" : "Pay " + money(review.rupees)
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
  );
  if (offer) {
    const standard = offer === "STANDARD_MONTHLY";
    const quote = membershipQuote(offer, standard ? standardCredits : trainingPlans[offer].credits, months);
    return <>
      <button type="button" className={brainOffer ? "audio-cta" : reportOffer ? "tp-btn" : "discovery-link"} disabled={!portal || busy || awaitingPayment}
        aria-haspopup="dialog" onClick={() => offerDialog.current?.showModal()}>
        {awaitingPayment ? "Confirming payment…" : brainOffer ? <>Unlock Pro <Icon name="arrow-right" size={16}/></> :
          reportOffer ? (standard ? "Unlock My Hybrid Assessment" : "Unlock My Elite Hybrid Assessment") :
          standard ? "Unlock Hybrid" : "Unlock Elite Hybrid"}
      </button>
      {notice && <p role="status">{notice}</p>}
      {portal && createPortal(<>
        <dialog ref={offerDialog} className="assessment-upgrade" aria-label={trainingPlans[offer].name + " membership"}>
          <div className="assessment-upgrade-tools">
            <BillingSwitch value={months} change={setMonths} />
            <button type="button" aria-label="Close plan" onClick={() => offerDialog.current?.close()}>×</button>
          </div>
          <MembershipCard plan={offer} quote={quote} audioPublished={audioPublished} changeCredits={standard ? setStandardCredits : undefined}>
            {scheduled ? <a className="membership-action" href="/app/subscriptions#manage-subscription">Manage scheduled renewal</a> :
              <button type="button" className="membership-action" disabled={mode === "closed" || busy}
                onClick={() => {
                  offerDialog.current?.close();
                  choose({kind:"plan", plan:offer, months, credits:quote.credits});
                }}>{mode === "closed" ? "Payments temporarily unavailable" : "Review payment · " + money(quote.rupees)}</button>}
          </MembershipCard>
        </dialog>
        {reviewDialog}
      </>, portal)}
    </>;
  }
  return (
    <>
      {paymentReturn && (
        <section className="wallet-history" role="status">
          {paymentReturn.scheduled ? "Billing change authorised for " + paymentReturn.scheduled + "." : paymentReturn.received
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
      {notice && <p role="status" className="wallet-notice">{notice}</p>}
      {isPro ? (
        <section className="pro-wallet" aria-label="Your membership">
          {summary}
          <CurrentPro months={currentMonths} endLabel={endLabel} expiry={expiry} scheduled={scheduled}
            disabled={busy || mode === "closed" || !renewalAt}
            onSwitch={months => choose({ kind: "plan", plan: "PRO_MONTHLY", months })} />
        </section>
      ) : (
        <section className="membership-stage" aria-label="Membership plans">
          {summary}
          <BillingSwitch value={months} change={setMonths} />
          <div className="membership-grid">
            {(Object.keys(trainingPlans) as TrainingPlan[]).map(code => {
              const plan = trainingPlans[code];
              const standard = code === "STANDARD_MONTHLY";
              const active = code === current;
              const changingPeriod = active && months !== currentMonths;
              const changing = active && (changingPeriod || standardCredits !== standardAllowance);
              const offered = membershipQuote(code, standard ? standardCredits : plan.credits, months);
              const blocked = mode === "closed" || busy || (changing && !renewalAt);
              return (
                <MembershipCard key={code} plan={code} quote={offered} active={active} changing={changing}
                  changeCredits={standard && !scheduled ? setStandardCredits : undefined} audioPublished={audioPublished}>
                  {scheduled ? (
                    <span className="membership-action is-current">
                      {scheduled.plan === code
                        ? (scheduled.months === 12 ? "Annual" : "Monthly") + " · " + scheduled.credits + " credits/mo from " + scheduled.switchDate
                        : "Renewal scheduled"}
                    </span>
                  ) : active && !changing ? (
                    <a href="#top-up" className="membership-action">Top up credits</a>
                  ) : (
                    <button type="button" className="membership-action" disabled={blocked}
                      onClick={() => choose({ kind: "plan", plan: code, credits: offered.credits, months })}>
                      {changingPeriod ? (months === 12 ? "Switch to annual" : "Switch to monthly")
                        : changing ? "Change at renewal" : current ? "Upgrade to Pro" : "Choose " + plan.name}
                    </button>
                  )}
                </MembershipCard>
              );
            })}
          </div>
        </section>
      )}
      {current && <section className="wallet-topup" id="top-up">
          <h2>Top up credits <span>One-time purchase</span></h2>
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
            disabled={mode === "closed" || busy || !quote.credits}
            onClick={() => choose({ kind: "pack", counts: quantities })}
          >
            Review {quote.credits.toLocaleString("en-IN")} credits · {money(quote.rupees)}
          </button>
      </section>}
      {subscriptions.length > 0 && <div id="manage-subscription">
      {subscriptions.map((item) => (
        <section className="wallet-history" key={item.id}>
          <h2>{item.label} · {item.months === 12 ? "Annual" : "Monthly"}</h2>
          <p>
            {item.state === "created"
              ? "Unfinished checkout. You can continue here or choose a different plan above."
              : item.switchDate && item.state === "authenticated" ? "Scheduled from " + item.switchDate
              : "Subscription status · " + item.state.replace(/_/g, " ").toLowerCase()}
          </p>
          {item.state === "created" &&
            ((item.plan === "STANDARD_MONTHLY" && standardBundles.some(b=>b.credits === item.credits)) ||
              (item.plan === "PRO_MONTHLY" && item.credits === trainingPlans.PRO_MONTHLY.credits)) && (
              <button
                type="button"
                className="tp-btn tp-btn-ghost"
                disabled={busy}
                onClick={() =>
                  choose({ kind: "plan", plan: item.plan as TrainingPlan, months:item.months, credits:item.credits })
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
      </div>}
      {reviewDialog}
    </>
  );
}

export function AssessmentUpgrade(props: Pick<Props, "subscriptions" | "audioPublished" | "current" | "mode" | "brainOffer" | "reportOffer"> & {offer: TrainingPlan}) {
  return <TrainingWallet {...props} summary={null} paymentReturn={null} endLabel="" currentMonths={1} standardAllowance={100} />;
}
