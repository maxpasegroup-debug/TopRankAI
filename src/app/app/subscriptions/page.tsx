import { validPaperCount } from "@/shared/daily-workload";
import { hasPublishedBrainAudio } from "@/server/platform/audio-pass";
import { monthStart } from "@/server/platform/pro";
import { WalletActivityDisclosure } from "@/components/platform/app/WalletActivityDisclosure";
import { standardBundles, isTrainingPlan } from "@/shared/training-wallet";
import { liveCheckoutEnabled } from "@/server/platform/razorpay";
import Link from "next/link";
import { Suspense } from "react";
import { aiUsageSummary } from "@/server/platform/ai-quota";
import { TrainingWallet } from "@/components/platform/app/TrainingWallet";
import { requireAuth } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { getSubscription } from "@/server/platform/subscriptions";
import { balance, featureObject } from "@/server/platform/training-wallet";
import { getCandidateExams } from "@/server/platform/candidate";
import { formatPrice, planLabel } from "@/shared/subscriptions";
import { planForSubscription } from "@/shared/plans";

import { rewardsWallet } from "@/server/platform/studio-rewards";
export const metadata = { title: "AI Wallet" };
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
  const [user, params] = await Promise.all([requireAuth(), searchParams]);
  const [subscription, exams, mandates, rewards, audioPublished] = await Promise.all([
    getSubscription(user.id),
    typeof params.target === "string" ? getCandidateExams(user.id) : [],
    prisma.billingCheckout.findMany({
      where: {
        userId: user.id,
        planId: { not: null },
        providerId: { not: null },
        OR: [
          {
            state: {
              in: [
                "active",
                "pending",
                "halted",
                "paused",
                "authenticated",
                "cancelling",
              ],
            },
          },
          { state: "created", expiresAt: { gt: new Date() } },
        ],
      },
      orderBy: { createdAt: "desc" },
    }),
    rewardsWallet(user.id),
    hasPublishedBrainAudio(),
  ]);
  const mode = liveCheckoutEnabled()
    ? "live"
    : process.env.NODE_ENV === "production"
      ? "closed"
      : "demo";
  const wallet = balance(subscription);
  const returnedLink = params.razorpay_payment_link_id;
  const checkoutId = params.checkout;
  const lookup =
    typeof checkoutId === "string" && /^[\da-f-]{36}$/i.test(checkoutId)
      ? { id: checkoutId }
      : typeof returnedLink === "string" &&
          /^plink_[A-Za-z0-9]+$/.test(returnedLink)
        ? { providerId: returnedLink }
        : null;
  const returnedCheckout = lookup
    ? await prisma.billingCheckout.findFirst({
        where: { userId: user.id, ...lookup },
        select: {
          state: true,
          switchAt: true,
          credits: true,
          charges: { select: { refundedPaise: true }, take: 1 },
        },
      })
    : null;
  const current = planForSubscription(subscription);
  const target = exams.find((exam) => exam.targetId === params.target);
  const count = Number(params.papers);
  const startMinutes = Number(params.start ?? target?.dailyStartMinutes ?? 480);
  const schedule =
    target &&
    validPaperCount(count) &&
    Number.isInteger(startMinutes) &&
    startMinutes >= 0 &&
    startMinutes < 1440
      ? { targetId: target.targetId, name: target.name, count, startMinutes }
      : undefined;

  const activeMandate = mandates.find(item => item.product === subscription?.plan && item.state === "active");
  const features = featureObject(subscription?.features);
  const currentMonths = activeMandate?.billingMonths === 12 || typeof features.annualAnchor === "string" ? 12 : 1;
  const standardAllowance = standardBundles.find(b => b.credits === (activeMandate?.credits ?? features.monthlyAllowance))?.credits ?? 100;
  const isPro = wallet.current && subscription?.plan === "PRO_MONTHLY";
  const endLabel = activeMandate ? "Renews on" : "Access until";
  const scheduled = returnedCheckout?.switchAt && returnedCheckout.state === "authenticated"
    ? date(returnedCheckout.switchAt) : undefined;
  return (
    <div className="training-wallet">
      <TrainingWallet
        summary={(
          <header className="wallet-summary">
            <div>
              <h1>{isPro ? "" : current.name + " · "}{wallet.monthly + wallet.extra + rewards.available} credits</h1>
              <span>{wallet.monthly} monthly · {wallet.extra} bonus &amp; top-up · {rewards.available} earned</span>
            </div>
            <nav aria-label="Wallet actions">
              {mode === "demo" && <span>Demo</span>}
              {!isPro && wallet.current && subscription?.endsAt && (
                <span>{currentMonths === 12 ? "Annual" : "Monthly"} · {standardAllowance.toLocaleString("en-IN")} credits/mo · {endLabel} {date(subscription.endsAt)}</span>
              )}
              {mandates.length > 0 && <a href="#manage-subscription">Manage renewal</a>}
              {wallet.current && <a href="#top-up">Top up</a>}
              <Link href="/app/referrals">Rewards</Link>
            </nav>
          </header>
        )}
        audioPublished={audioPublished}
        initialMonths={params.months === "12" ? 12 : params.months === "1" ? 1 : currentMonths}
        initialCredits={params.plan === "STANDARD_MONTHLY" ? standardBundles.find(b => b.credits === Number(params.credits))?.credits ?? standardAllowance : standardAllowance}
        currentMonths={currentMonths}
        standardAllowance={standardAllowance}
        renewalAt={wallet.current ? subscription?.endsAt?.toISOString() : undefined}
        endLabel={endLabel}
        expiry={wallet.current && subscription?.endsAt ? date(subscription.endsAt) : undefined}
        initialPlan={
          typeof params.plan === "string" && isTrainingPlan(params.plan)
            ? params.plan
            : undefined
        }
        paymentReturn={
          returnedCheckout
            ? {
                scheduled,
                received: returnedCheckout.charges.length > 0,
                refunded: (returnedCheckout.charges[0]?.refundedPaise ?? 0) > 0,
                closed: ["expired", "cancelled"].includes(
                  returnedCheckout.state,
                ),
                credits: returnedCheckout.credits,
              }
            : null
        }
        current={wallet.current ? subscription!.plan : ""}
        mode={mode}
        subscriptions={mandates.map((item) => ({
          id: item.id,
          label: planLabel(item.product),
          switchDate: item.switchAt && item.switchAt > new Date() ? date(item.switchAt) : undefined,
          plan: item.product,
          state: item.state, credits:item.credits, months:item.billingMonths === 12 ? 12 : 1,
        }))}
        schedule={schedule}
      />
      <p className="wallet-credit-note">
        Monthly credits are spent first and expire at the end of each allowance month.
      </p>
      <Suspense
        fallback={
          <div
            className="tp-skeleton"
            aria-label="Loading wallet history"
            style={{ height: 90 }}
          />
        }
      >
        <WalletActivity
          userId={user.id}
          showAllowance={!wallet.current && !wallet.extra}
        />
      </Suspense>
    </div>
  );
}

async function WalletActivity({
  userId,
  showAllowance,
}: {
  userId: string;
  showAllowance: boolean;
}) {
  const [history, usage, evaReplies, charges, passes, papers] = await Promise.all([
    prisma.mockPayment.findMany({
      where: { userId: userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 50,
    }),
    aiUsageSummary(userId),
    prisma.activityCharge.count({where:{userId,reply:{not:null},createdAt:{gte:monthStart()}}}),
    prisma.billingCharge.findMany({
      where: { checkout: { userId: userId } },
      include: { checkout: { select: { product: true, credits: true } } },
      orderBy: { paidAt: "desc" },
      take: 50,
    }),
    prisma.audioPass.findMany({
      where: { userId: userId },
      orderBy: { start: "desc" },
      take: 30,
    }),
    prisma.activityCharge.findMany({where:{userId,paperState:{not:null}},orderBy:{createdAt:"desc"},take:30,
      select:{operation:true,createdAt:true,cost:true,paperState:true}}),
  ]);
  return (
    <>
      <WalletActivityDisclosure>
        <article><span>EVA chat replies</span><strong>{evaReplies} used</strong></article>
        {usage.map((row) => (
          <article key={row.feature}>
            <span>{row.label}</span>
            <strong>
              {row.used} used
              {(row.feature === "feedback" || showAllowance) &&
                " / " + row.allowance}
            </strong>
          </article>
        ))}
        <Link className="tp-text-link" href="/app/dream-book">
          Manage my exam schedule
        </Link>
      </WalletActivityDisclosure>
      <section className="wallet-history">
        <h2>Wallet history</h2>
        {papers.map(paper => (
          <article key={paper.operation}><strong>Scheduled exam</strong><span>{date(paper.createdAt)} · {paper.paperState === "refunded" ? "Refunded in full" : paper.cost + " credits " + (paper.paperState === "pending" ? "reserved" : "spent")}</span></article>
        ))}
        {passes.map((p) => (
          <article key={p.id}>
            <strong>Audio pass</strong>
            <span>
              {date(p.start)} · {p.monthly + p.purchased + p.earned} credits
              spent · Confirmed
            </span>
          </article>
        ))}
        {charges.map((row) => (
          <article key={row.id}>
            <div>
              <strong>
                {row.checkout.product === "TOPUP"
                  ? row.checkout.credits + " credit top-up"
                  : planLabel(row.checkout.product) + " plan"}
              </strong>
              <small>
                {date(row.paidAt)} · {row.id}
                {row.refundedPaise > 0
                  ? " · Refunded " + formatPrice(row.refundedPaise)
                  : " · Paid"}
              </small>
            </div>
            <strong>{formatPrice(row.amountPaise)}</strong>
          </article>
        ))}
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
        ) : charges.length || passes.length ? null : (
          <p>Your plan and top-up receipts will appear here.</p>
        )}
      </section>
    </>
  );
}
