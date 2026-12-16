"use server";
import { requireAuth } from "@/server/auth/session";
import { prisma } from "@/server/db";
import {
  livePurchaseConsent,
  walletPurchase,
  type PaymentSession,
} from "@/shared/wallet-purchase";
import { z } from "zod";
import { packQuote, membershipQuote, trainingPlans } from "@/shared/training-wallet";
import {
  checkPlan,
  gateway,
  liveCheckoutEnabled,
  validCheckoutSignature,
} from "@/server/platform/razorpay";
import { handleRazorpayEvent } from "@/server/platform/razorpay-events";
import { savedScheduleConflict } from "@/server/platform/schedule-conflicts";
import { balance, featureObject, lockAccount } from "@/server/platform/training-wallet";
import { revalidatePath } from "next/cache";

type CheckoutResult =
  | { ok: true; session: PaymentSession }
  | { ok: false; message: string };
const pending = ["creating", "created"];

async function discardUnpaidCheckout(
  userId: string,
  id: string,
  nextPlanId: string,
) {
  const item = await prisma.billingCheckout.findFirst({
    where: { id, userId, planId: { not: nextPlanId } },
  });
  if (!item?.providerId) return false;
  if (["expired", "cancelled"].includes(item.state)) return true;
  if (item.state !== "created") return false;
  const path = "subscriptions/" + encodeURIComponent(item.providerId);
  const remote = await gateway<{ status: string; paid_count: number }>(path);
  if (remote.status === "created" && remote.paid_count === 0) {
    const cancelled = await gateway<{ status: string }>(path + "/cancel", {
      cancel_at_cycle_end: 0,
    });
    if (cancelled.status !== "cancelled") return false;
  } else if (!["expired", "cancelled"].includes(remote.status)) return false;
  await prisma.billingCheckout.updateMany({
    where: { id, userId, state: "created" },
    data: { state: remote.status === "expired" ? "expired" : "cancelled" },
  });
  return true;
}
export async function openRazorpayCheckout(
  raw: unknown,
): Promise<CheckoutResult> {
  const user = await requireAuth();
  if (!liveCheckoutEnabled() || !["CANDIDATE", "STUDENT"].includes(user.role))
    return { ok: false, message: "Paid checkout is currently unavailable." };
  const parsed = walletPurchase.safeParse(raw);
  if (!parsed.success)
    return { ok: false, message: "Check your selection and try again." };
  const order = parsed.data;
  const consent = livePurchaseConsent.safeParse(raw);
  if (!consent.success)
    return {
      ok: false,
      message: "Reopen AI Wallet to review the current price and accept the payment terms.",
    };
  const monthly = order.kind === "plan";
  const switchAt = monthly && order.switchAt ? new Date(order.switchAt) : null;
  const replaceId = consent.data.replaceRenewalId;
  if ((replaceId && !switchAt) || (monthly && switchAt && (order.schedule || switchAt.getTime() <= Date.now())))
    return { ok: false, message: "Refresh your wallet to review the current renewal date." };
  const product = monthly ? order.plan : "TOPUP";
  const quote = monthly ? membershipQuote(order.plan, order.credits, order.months) : packQuote(order.counts);
  if (!quote.credits)
    return { ok: false, message: "Choose at least one pack." };
  let reserved = false;
  try {
    const planId = monthly ? await checkPlan(order.plan, quote.credits, order.months) : null;
    const expiresAt = new Date(Math.min(Date.now() + 60 * 60_000, switchAt?.getTime() ?? Infinity));
    const amountPaise = quote.rupees * 100;
    if (monthly && consent.data.replaceUnpaidId) {
      if (order.schedule) {
        const conflict = await savedScheduleConflict(prisma,user.id,undefined,order.schedule);
        if (conflict) return {ok:false,message:conflict};
      }
      if (
        order.schedule &&
        !(await prisma.candidateExamTarget.findFirst({
          where: { id: order.schedule.targetId, userId: user.id, active: true },
        }))
      )
        return {
          ok: false,
          message: "Reopen your active exam schedule and try again.",
        };
      if (
        !(await discardUnpaidCheckout(
          user.id,
          consent.data.replaceUnpaidId,
          planId!,
        ))
      )
        return {
          ok: false,
          message:
            "Your existing subscription changed. Refresh the wallet to check its status before paying.",
        };
    }
    const session = (
      checkoutId: string,
      providerId: string,
    ): CheckoutResult => ({
      ok: true,
      session: {
        checkoutId,
        providerId,
        keyId: process.env.RAZORPAY_KEY_ID!,
        kind: order.kind,
        amountPaise,
        description: monthly
          ? trainingPlans[order.plan].name + (order.months === 12 ? " annual subscription" : " monthly subscription")
          : quote.credits + " training credits",
      },
    });
    const reservation = await prisma.$transaction(async (tx) => {
      await lockAccount(tx, user.id);
      const sub = await tx.subscription.findUnique({ where: { userId: user.id } });
      const active = balance(sub).current;
      if (!monthly && !active) return { error: "Activate Standard or Pro before adding credits." };
      if (monthly) {
        if (switchAt) {
          const features = featureObject(sub?.features);
          const currentMonths = typeof features.annualAnchor === "string" ? 12 : 1;
          if (!active || sub?.plan !== product || sub.endsAt?.getTime() !== switchAt.getTime())
            return { error: "Your membership changed. Refresh the wallet to review your billing period." };
          let allowance = features.monthlyAllowance ?? trainingPlans[order.plan].credits;
          if (replaceId) {
            const previous = await tx.billingCheckout.findFirst({
              where: { id: replaceId, userId: user.id, product, billingMonths: currentMonths,
                state: "active", providerId: { not: null }, planId: { not: null } },
            });
            if (!previous) return { error: "Refresh your wallet to check the current renewal." };
            allowance = previous.credits;
          }
          const changingBundle = order.plan === "STANDARD_MONTHLY" && quote.credits !== allowance;
          if (order.months === currentMonths && !changingBundle)
            return { error: "This is your current plan. Choose Top up for extra credits." };
        } else if (active && (sub?.plan === product || sub?.plan === "PRO_MONTHLY")) {
          return { error: "Your membership already includes this plan. You can add credits in the wallet." };
        }
      }
      const recordConsent = (id: string) =>
        tx.auditEvent.create({
          data: {
            actorId: user.id,
            entity: "BillingCheckout",
            entityId: id,
            action: "PAYMENT_TERMS_ACCEPTED",
            detail: JSON.stringify({
              version: consent.data.agreement,
              switchAt, replaceRenewalId: replaceId,
              product,
              amountPaise,
              credits: quote.credits,
              currency: "INR",
              billingCycles: monthly ? (order.months === 12 ? 2 : 12) : 1,
              billingMonths: monthly ? order.months : 1,
            }),
          },
        });
      if (
        monthly &&
        order.schedule &&
        !(await tx.candidateExamTarget.findFirst({
          where: { id: order.schedule.targetId, userId: user.id, active: true },
        }))
      ) {
        return { error: "Reopen your active exam schedule and try again." };
      }
      if (monthly && order.schedule) {
        const conflict = await savedScheduleConflict(tx,user.id,undefined,order.schedule);
        if (conflict) return {error:conflict};
      }
      const existing = await tx.billingCheckout.findUnique({
        where: { id: order.id },
      });
      if (existing) {
        if (
          existing.userId !== user.id ||
          existing.product !== product ||
          existing.switchAt?.getTime() !== switchAt?.getTime() ||
          existing.amountPaise !== amountPaise ||
          existing.planId !== planId ||
          existing.credits !== quote.credits ||
          existing.expiresAt <= new Date() ||
          !pending.includes(existing.state)
        )
          return { error: "Reopen checkout to start a new purchase." };
        if (!existing.providerId)
          return {
            error: "Your checkout is being prepared. Try again shortly.",
          };
        if (!monthly && !existing.providerId.startsWith("order_"))
          return {
            error: "Close the review and select your credit pack again.",
          };
        await recordConsent(existing.id);
        return { resume: { id: existing.id, providerId: existing.providerId } };
      }
      if (monthly) {
        const other = await tx.billingCheckout.findFirst({
          where: {
            userId: user.id,
            planId: { not: null },
            ...(replaceId ? { id: { not: replaceId } } : {}),
            OR: [
              { state: { in: pending }, expiresAt: { gt: new Date() } },
              {
                state: {
                  in: [
                    "active",
                    "pending",
                    "halted",
                    "paused",
                    "cancelling",
                    "authenticated",
                  ],
                },
              },
            ],
          },
        });
        if (other) {
          if (
            other.switchAt?.getTime() === switchAt?.getTime() &&
            other.product === product && other.amountPaise === amountPaise && other.credits === quote.credits && other.planId === planId &&
            other.providerId &&
            pending.includes(other.state) &&
            other.expiresAt > new Date()
          ) {
            if (order.schedule)
              await tx.billingCheckout.update({
                where: { id: other.id },
                data: { schedule: order.schedule },
              });
            await recordConsent(other.id);
            return { resume: { id: other.id, providerId: other.providerId } };
          }
          return {
            error:
              "You already have a subscription or an open monthly checkout. Manage it in your wallet first.",
          };
        }
      }
      await tx.billingCheckout.create({
        data: {
          id: order.id,
          userId: user.id,
          product,
          amountPaise,
          credits: quote.credits,
          expiresAt,
          switchAt,
          billingMonths: monthly ? order.months : 1,
          planId,
          ...(monthly && order.schedule ? { schedule: order.schedule } : {}),
        },
      });
      await recordConsent(order.id);
      return { create: true };
    });
    if (reservation.error) return { ok: false, message: reservation.error };
    if (reservation.resume)
      return session(reservation.resume.id, reservation.resume.providerId);
    reserved = true;
    const options = {
      expire_by: Math.floor(expiresAt.getTime() / 1000),
      notes: { toprank_checkout: order.id },
    };
    const remote = await gateway<{ id: string; start_at?: number }>(
      monthly ? "subscriptions" : "orders",
      monthly
        ? {
            ...options,
            plan_id: planId,
            ...(switchAt ? { start_at: Math.ceil(switchAt.getTime() / 1000) } : {}),
            total_count: order.months === 12 ? 2 : 12,
            quantity: 1,
            customer_notify: 0,
          }
        : {
            amount: amountPaise,
            currency: "INR",
            receipt: order.id,
            notes: options.notes,
          },
    );
    if (!(monthly ? /^sub_[a-z0-9]+$/i : /^order_[a-z0-9]+$/i).test(remote.id))
      throw new Error("Invalid checkout reference");
    if (switchAt && remote.start_at !== Math.ceil(switchAt.getTime() / 1000))
      throw new Error("Unexpected renewal date");
    // Create and validate the replacement before ending the old renewal. Never
    // release the payment sheet while another mandate can charge for that date.
    if (replaceId && !(await cancelWalletSubscription(replaceId)).ok)
      throw new Error("Previous renewal still active");
    const issued = await prisma.billingCheckout.updateMany({
      where: { id: order.id, state: "creating" },
      data: { state: "created", providerId: remote.id },
    });
    if (!issued.count) throw new Error("Reservation no longer available");
    return session(order.id, remote.id);
  } catch {
    // No provider reference was returned to the browser. Release only our own
    // unissued reservation so a failed request cannot block another selection.
    if (reserved)
      await prisma.billingCheckout.updateMany({
        where: {
          id: order.id,
          userId: user.id,
          state: "creating",
          providerId: null,
        },
        data: { state: "failed" },
      });
    return {
      ok: false,
      message:
        "Razorpay checkout could not open. Check your wallet before trying again.",
    };
  }
}

const checkoutResponse = z.object({
  checkoutId: z.uuid(),
  paymentId: z.string().regex(/^pay_[a-z0-9]+$/i),
  signature: z.string().regex(/^[a-f0-9]{64}$/i),
});
export async function verifyWalletCheckout(raw: unknown) {
  const user = await requireAuth();
  const parsed = checkoutResponse.safeParse(raw);
  if (!parsed.success) return { ok: false };
  const { checkoutId, paymentId, signature } = parsed.data;
  const item = await prisma.billingCheckout.findFirst({
    where: { id: checkoutId, userId: user.id },
  });
  if (
    !item?.providerId ||
    !validCheckoutSignature(item.providerId, paymentId, signature)
  )
    return { ok: false };
  if (item.providerId.startsWith("order_")) {
    // Settlement re-reads the payment's capture status, order ID, currency and amount.
    // A delayed capture is completed by the signed order.paid webhook.
    try {
      await handleRazorpayEvent({
        event: "order.paid",
        payload: {
          order: { entity: { id: item.providerId, receipt: item.id } },
          payment: { entity: { id: paymentId } },
        },
      });
    } catch {
      return { ok: true };
    }
  }
  return { ok: true };
}

export async function cancelWalletSubscription(id: string) {
  const user = await requireAuth();
  const item = await prisma.billingCheckout.findFirst({
    where: { id, userId: user.id, planId: { not: null } },
  });
  if (!item?.providerId)
    return { ok: false, message: "Subscription unavailable." };
  try {
    if (
      !["cancelled", "completed", "expired", "cancelling"].includes(item.state)
    ) {
      const result = await gateway<{ status: string }>(
        "subscriptions/" + encodeURIComponent(item.providerId) + "/cancel",
        { cancel_at_cycle_end: 0 },
      );
      if (result.status !== "cancelled")
        throw new Error("Cancellation pending");
      await prisma.billingCheckout.update({
        where: { id },
        data: { state: "cancelled" },
      });
    }
    revalidatePath("/app/subscriptions");
    return {
      ok: true,
      message:
        item.state === "created"
          ? "Your unfinished checkout is closed."
          : "Automatic charges are cancelled. Your paid access continues until the end of your current period.",
    };
  } catch {
    return {
      ok: false,
      message:
        "Cancellation could not be confirmed. Check your wallet or contact support.",
    };
  }
}
