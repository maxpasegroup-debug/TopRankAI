"use server";
import { requireAuth } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { walletPurchase } from "@/shared/wallet-purchase";
import { packQuote, trainingPlans } from "@/shared/training-wallet";
import {
  checkPlan,
  gateway,
  liveCheckoutEnabled,
} from "@/server/platform/razorpay";
import { lockAccount } from "@/server/platform/training-wallet";
import { revalidatePath } from "next/cache";

type CheckoutResult =
  | { ok: true; url: string }
  | { ok: false; message: string };
const pending = ["creating", "created", "authenticated"];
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
  const monthly = order.kind === "plan";
  const product = monthly ? order.plan : "TOPUP";
  const quote = monthly ? trainingPlans[order.plan] : packQuote(order.counts);
  if (!quote.credits)
    return { ok: false, message: "Choose at least one pack." };
  try {
    const planId = monthly ? await checkPlan(order.plan) : null;
    const expiresAt = new Date(Date.now() + 60 * 60_000);
    const amountPaise = quote.rupees * 100;
    const reservation = await prisma.$transaction(async (tx) => {
      await lockAccount(tx, user.id);
      const existing = await tx.billingCheckout.findUnique({
        where: { id: order.id },
      });
      if (existing) {
        if (
          existing.userId !== user.id ||
          existing.product !== product ||
          existing.amountPaise !== amountPaise ||
          existing.expiresAt <= new Date() ||
          !pending.includes(existing.state)
        )
          return { error: "Reopen checkout to start a new purchase." };
        return existing.checkoutUrl
          ? { url: existing.checkoutUrl }
          : { error: "Your checkout is being prepared. Try again shortly." };
      }
      if (monthly) {
        const other = await tx.billingCheckout.findFirst({
          where: {
            userId: user.id,
            planId: { not: null },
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
            other.product === product &&
            other.checkoutUrl &&
            pending.includes(other.state) &&
            other.expiresAt > new Date()
          )
            return { url: other.checkoutUrl };
          return {
            error:
              "You already have a subscription or an open monthly checkout. Manage it in your wallet first.",
          };
        }
        if (
          order.schedule &&
          !(await tx.candidateExamTarget.findFirst({
            where: {
              id: order.schedule.targetId,
              userId: user.id,
              active: true,
            },
          }))
        )
          return { error: "Reopen your active exam schedule and try again." };
      }
      await tx.billingCheckout.create({
        data: {
          id: order.id,
          userId: user.id,
          product,
          amountPaise,
          credits: quote.credits,
          expiresAt,
          planId,
          ...(monthly && order.schedule ? { schedule: order.schedule } : {}),
        },
      });
      return { create: true };
    });
    if (reservation.error) return { ok: false, message: reservation.error };
    if (reservation.url) return { ok: true, url: reservation.url };
    const options = {
      expire_by: Math.floor(expiresAt.getTime() / 1000),
      notes: { toprank_checkout: order.id },
    };
    const remote = await gateway<{ id: string; short_url: string }>(
      monthly ? "subscriptions" : "payment_links",
      monthly
        ? {
            ...options,
            plan_id: planId,
            total_count: 12,
            quantity: 1,
            customer_notify: 0,
          }
        : {
            ...options,
            amount: amountPaise,
            currency: "INR",
            description: quote.credits + " TopRank training credits",
            reference_id: order.id,
            accept_partial: false,
            callback_method: "get",
            callback_url: new URL("/app/subscriptions", process.env.APP_URL)
              .href,
          },
    );
    const url = new URL(remote.short_url);
    if (url.protocol !== "https:" || !remote.id)
      throw new Error("Invalid checkout URL");
    await prisma.billingCheckout.updateMany({
      where: { id: order.id, state: "creating" },
      data: { state: "created", providerId: remote.id, checkoutUrl: url.href },
    });
    return { ok: true, url: url.href };
  } catch {
    return {
      ok: false,
      message:
        "Razorpay checkout could not open. Check your wallet before trying again.",
    };
  }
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
        "Automatic charges are cancelled. Your paid access continues until the end of your current period.",
    };
  } catch {
    return {
      ok: false,
      message:
        "Cancellation could not be confirmed. Check your wallet or contact support.",
    };
  }
}
