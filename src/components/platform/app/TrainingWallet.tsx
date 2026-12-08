"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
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
  current: string;
  schedule?: {
    targetId: string;
    name: string;
    count: number;
    startMinutes: number;
  };
};
const money = (rupees: number) => "₹" + rupees.toLocaleString("en-IN");

export function TrainingWallet({ current, schedule }: Props) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [pack, setPack] = useState(1);
  const [counts, setCounts] = useState([1, 0, 0]);
  const [order, setOrder] = useState<(Selection & { id: string }) | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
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
    setNotice("");
    setError("");
    setOrder({ ...selection, id: crypto.randomUUID() });
    dialog.current?.showModal();
  }
  function confirm() {
    if (!order || busy) return;
    start(async () => {
      try {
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
        setError("Could not confirm your purchase. Try again.");
      }
    });
  }
  return (
    <>
      <div className="wallet-offers">
        {(Object.keys(trainingPlans) as TrainingPlan[]).map((code) => {
          const plan = trainingPlans[code];
          return (
            <article
              key={code}
              className={
                "wallet-plan " + (code === "PRO_MONTHLY" ? "wallet-pro" : "")
              }
            >
              <Icon
                name={code === "PRO_MONTHLY" ? "crown" : "layers"}
                size={26}
              />
              <h2>{plan.name}</h2>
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
              <button
                className="tp-btn"
                disabled={current === code}
                onClick={() => choose({ kind: "plan", plan: code })}
              >
                {current === code ? "Current plan" : "Choose " + plan.name}
              </button>
            </article>
          );
        })}
        <section className="wallet-packs">
          <h2>Top up credits</h2>
          <p>One-time packs. Top-up credits stay in your wallet until used.</p>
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
            disabled={!quote.credits}
            onClick={() => choose({ kind: "pack", counts: quantities })}
          >
            Review {quote.credits} credits · {money(quote.rupees)}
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
        <span className="tp-section-label">Demo checkout</span>
        <h2 id="demo-review">Review your selection</h2>
        {review && (
          <>
            <p>
              {order?.kind === "plan"
                ? trainingPlans[order.plan].name + " · one month"
                : "One-time credit top-up"}
            </p>
            <strong>
              {review.credits} credits · {money(review.rupees)}
            </strong>
          </>
        )}
        <p>
          No money is collected.{" "}
          {order?.kind === "plan"
            ? "Your demo plan starts today. It replaces your current plan and monthly allowance. Top-ups are retained. Renew manually after one month."
            : "Credits will be added to your demo wallet."}
        </p>
        {schedule && order?.kind === "plan" && (
          <p>
            Your {schedule.name} schedule will change to {schedule.count} papers
            per day.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="path-actions">
          <button className="tp-btn" disabled={busy} onClick={confirm}>
            {busy ? "Confirming…" : "Confirm demo purchase"}
          </button>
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
