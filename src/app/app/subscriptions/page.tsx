import Link from "next/link";
import { aiUsageSummary } from "@/server/platform/ai-quota";
import { TrainingWallet } from "@/components/platform/app/TrainingWallet";
import { requireAuth } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { getSubscription } from "@/server/platform/subscriptions";
import { balance } from "@/server/platform/training-wallet";
import { getCandidateExams } from "@/server/platform/candidate";
import { formatPrice, planLabel } from "@/shared/subscriptions";
import { planForSubscription } from "@/shared/plans";

export const metadata = { title: "Wallet and subscriptions" };
const date = (value: Date) =>
  value.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
export default async function WalletPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireAuth();
  const [subscription, history, exams, usage, params] = await Promise.all([
    getSubscription(user.id),
    prisma.mockPayment.findMany({
      where: { userId: user.id },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 50,
    }),
    getCandidateExams(user.id),
    aiUsageSummary(user.id),
    searchParams,
  ]);
  const wallet = balance(subscription);
  const current = planForSubscription(subscription);
  const target = exams.find((exam) => exam.targetId === params.target);
  const count = Number(params.papers);
  const startMinutes = Number(params.start ?? target?.dailyStartMinutes ?? 480);
  const schedule =
    target &&
    Number.isInteger(count) &&
    count >= 1 &&
    count <= 8 &&
    Number.isInteger(startMinutes) &&
    startMinutes >= 0 &&
    startMinutes < 1440
      ? { targetId: target.targetId, name: target.name, count, startMinutes }
      : undefined;

  return (
    <div className="training-wallet">
      <header className="wallet-head">
        <div>
          <span className="tp-section-label">Wallet · Demo purchases</span>
          <h1>Plans &amp; credits</h1>
          <p>
            Choose your monthly training plan or add credits for extra study
            sessions.
          </p>
        </div>
        <div className="wallet-balance">
          <span>{current.name} balance</span>
          <strong>{wallet.monthly + wallet.extra} credits</strong>
          <small>
            {wallet.monthly} monthly · {wallet.extra} top-up
          </small>
        </div>
      </header>
      <TrainingWallet
        current={wallet.current ? subscription!.plan : ""}
        schedule={schedule}
      />
      <p>
        One credit covers one AI topic note or generated study plan. Monthly
        credits expire at the end of the plan and are used first.
        {wallet.current && subscription?.endsAt
          ? " Your plan ends on " + date(subscription.endsAt) + "."
          : ""}
      </p>
      <details className="wallet-history wallet-usage">
        <summary>This month's AI activity</summary>
        {usage.map((row) => (
          <article key={row.feature}>
            <span>{row.label}</span>
            <strong>
              {row.used} used
              {(row.feature === "feedback" ||
                (!wallet.current && !wallet.extra)) &&
                " / " + row.allowance}
            </strong>
          </article>
        ))}
        <Link className="tp-text-link" href="/app/exams">
          Manage my exam schedule
        </Link>
      </details>
      <section className="wallet-history">
        <h2>Wallet history</h2>
        {history.length ? (
          history.map((row) => (
            <article key={row.id}>
              <div>
                <strong>
                  {row.plan.startsWith("TOPUP_")
                    ? row.plan.slice(6) + " credit top-up"
                    : planLabel(row.plan) + " plan"}
                </strong>
                <small>
                  {date(row.createdAt)} ·{" "}
                  {row.status === "SUCCESS" ? "Demo purchase" : "Declined"}
                </small>
              </div>
              <strong>{formatPrice(row.amountPaise)}</strong>
            </article>
          ))
        ) : (
          <p>Your plan and top-up receipts will appear here.</p>
        )}
      </section>
    </div>
  );
}
