import { savedScheduleConflict } from "@/server/platform/schedule-conflicts";
import { MAX_STORED_PAPERS } from "@/shared/daily-workload";
import { z } from "zod";
import { prisma } from "@/server/db";
import { lockAccount, featureObject } from "./training-wallet";
import { gateway } from "./razorpay";

const source = z.object({
  id: z.string(),
  status: z.string().optional(),
  plan_id: z.string().optional(),
  reference_id: z.string().nullish(),
  receipt: z.string().nullish(),
  current_start: z.number().nullish(),
  current_end: z.number().nullish(),
  notes: z.unknown().optional(),
});
const envelope = z.object({
  event: z.string(),
  payload: z.object({
    subscription: z.object({ entity: source }).optional(),
    payment_link: z.object({ entity: source }).optional(),
    order: z.object({ entity: source }).optional(),
    payment: z.object({ entity: z.object({ id: z.string() }) }).optional(),
    refund: z
      .object({ entity: z.object({ payment_id: z.string() }) })
      .optional(),
  }),
});
type RemotePayment = {
  order_id?: string;
  id: string;
  status: string;
  amount: number;
  amount_refunded: number;
  currency: string;
  created_at: number;
};
const terminal = ["cancelled", "completed", "expired"];
const states = new Set([
  "created",
  "authenticated",
  "active",
  "pending",
  "halted",
  "paused",
  "cancelled",
  "completed",
  "expired",
]);
const scheduleSchema = z.object({
  targetId: z.string(),
  count: z.number().int().min(1).max(MAX_STORED_PAPERS),
  startMinutes: z.number().int(),
});

export async function handleRazorpayEvent(input: unknown) {
  const { event, payload } = envelope.parse(input);
  const refund = event === "refund.processed";
  const charge =
    event === "subscription.charged" ||
    event === "payment_link.paid" ||
    event === "order.paid";
  if (
    !refund &&
    !charge &&
    !event.startsWith("subscription.") &&
    !event.startsWith("payment_link.")
  )
    return;
  const entity =
    payload.subscription?.entity ??
    payload.payment_link?.entity ??
    payload.order?.entity;
  const paymentId = refund
    ? payload.refund?.entity.payment_id
    : payload.payment?.entity.id;
  let checkoutId: string | undefined;
  if (refund && paymentId) {
    const paid = await prisma.billingCharge.findUnique({
      where: { id: paymentId },
      select: { checkoutId: true },
    });
    checkoutId = paid?.checkoutId;
    // A refund can precede the capture webhook. Capture reads the authoritative cumulative refund.
  } else if (entity) {
    const notes = z
      .object({ toprank_checkout: z.uuid() })
      .safeParse(entity.notes);
    checkoutId = notes.success
      ? notes.data.toprank_checkout
      : (entity.reference_id ?? entity.receipt ?? undefined);
  }
  if (!checkoutId || !z.uuid().safeParse(checkoutId).success) return;
  const checkout = await prisma.billingCheckout.findUnique({
    where: { id: checkoutId },
  });
  if (!checkout) return;
  const monthly = !!checkout.planId;
  // An unissued replacement must never be resumable through a creation webhook.
  if (checkout.switchAt && !checkout.providerId && !charge && !refund) return;
  if (
    event === "order.paid" &&
    (monthly || checkout.providerId?.startsWith("plink_"))
  )
    return;
  if (
    entity &&
    ((checkout.providerId && entity.id !== checkout.providerId) ||
      (monthly
        ? entity.plan_id !== checkout.planId
        : (event === "order.paid" ? entity.receipt : entity.reference_id) !==
          checkout.id))
  )
    throw new Error("Checkout mismatch");
  if (charge && ((event === "subscription.charged") !== monthly || !entity))
    throw new Error("Payment type mismatch");
  if (
    (charge || refund) &&
    (!paymentId || !/^pay_[A-Za-z0-9]+$/.test(paymentId))
  )
    throw new Error("Payment missing");
  const payment =
    charge || refund
      ? await gateway<RemotePayment>(
          "payments/" + encodeURIComponent(paymentId!),
        )
      : undefined;
  if (
    payment &&
    (payment.id !== paymentId ||
      !["captured", "refunded"].includes(payment.status) ||
      payment.currency !== "INR" ||
      (event === "order.paid" && payment.order_id !== entity?.id) ||
      payment.amount !== checkout.amountPaise ||
      !Number.isSafeInteger(payment.amount_refunded) ||
      payment.amount_refunded < 0 ||
      payment.amount_refunded > payment.amount)
  )
    throw new Error("Capture mismatch");
  const cycleEnd =
    monthly && charge && entity?.current_end
      ? new Date(entity.current_end * 1000)
      : null;
  if (monthly && charge && !cycleEnd) throw new Error("Billing cycle missing");
  // A fresh provider read prevents replayed lifecycle events from reopening a cancelled mandate.
  let status = entity?.status;
  if (monthly && entity && !charge) {
    const current = await gateway<{ status: string }>(
      "subscriptions/" + encodeURIComponent(entity.id),
    );
    status = current.status;
  }
  await prisma.$transaction(async (tx) => {
    await lockAccount(tx, checkout.userId);
    const latest = await tx.billingCheckout.findUniqueOrThrow({
      where: { id: checkout.id },
    });
    if (entity && latest.providerId && latest.providerId !== entity.id)
      throw new Error("Provider ID changed");
    const state =
      monthly && status && states.has(status)
        ? status
        : !monthly && charge
          ? "paid"
          : status;
    if (entity)
      await tx.billingCheckout.update({
        where: { id: checkout.id },
        data: {
          providerId: entity.id,
          ...(state && !terminal.includes(latest.state) ? { state } : {}),
        },
      });
    if (!payment) return;
    const prior = await tx.billingCharge.findUnique({
      where: { id: payment.id },
    });
    if (prior && prior.checkoutId !== checkout.id)
      throw new Error("Duplicate payment identity");
    const refunded = Math.max(
      prior?.refundedPaise ?? 0,
      payment.amount_refunded,
    );
    if (prior && refunded === prior.refundedPaise) return;
    const paidAt = new Date(payment.created_at * 1000);
    const sub = await tx.subscription.findUnique({
      where: { userId: checkout.userId },
    });
    const features = featureObject(sub?.features);
    const refundedCredits = (paise: number) =>
      Math.floor((checkout.credits * paise) / checkout.amountPaise);
    const refundDelta =
      refundedCredits(refunded) - refundedCredits(prior?.refundedPaise ?? 0);
    if (!monthly) {
      const extra =
        Number(features.extraCredits ?? 0) +
        (prior ? 0 : checkout.credits) -
        refundDelta;
      const data = { features: { ...features, extraCredits: extra } };
      await tx.subscription.upsert({
        where: { userId: checkout.userId },
        create: { userId: checkout.userId, ...data },
        update: data,
      });
    } else if (
      (!prior &&
        cycleEnd &&
        (!features.razorpayCycleEnd ||
          cycleEnd.getTime() > Number(features.razorpayCycleEnd))) ||
      features.razorpayPayment === payment.id
    ) {
      const end = cycleEnd ?? prior?.cycleEnd;
      if (!end) throw new Error("Subscription end missing");
      const available = prior
        ? Number(features.monthlyCredits ?? 0)
        : checkout.credits;
      const data = {
        plan: checkout.product,
        status:
          refunded === payment.amount
            ? ("CANCELLED" as const)
            : ("ACTIVE" as const),
        startsAt: paidAt,
        endsAt: end,
        features: {
          ...features,
          annualAnchor: checkout.billingMonths === 12 ? (prior ? features.annualAnchor : new Date((entity?.current_start ?? payment.created_at) * 1000).toISOString()) : null,
          annualPeriod: prior ? Number(features.annualPeriod ?? 0) : 0,
          monthlyAllowance: checkout.credits - refundedCredits(refunded),
          monthlyCredits: Math.max(0, available - refundDelta),
          razorpayCycleEnd: end.getTime(),
          razorpayPayment: payment.id,
        },
      };
      await tx.subscription.upsert({
        where: { userId: checkout.userId },
        create: { userId: checkout.userId, ...data },
        update: data,
      });
      const schedule = scheduleSchema.safeParse(checkout.schedule);
      if (
        !prior &&
        schedule.success &&
        !refunded &&
        !(await tx.billingCharge.count({ where: { checkoutId: checkout.id } }))
      ) {
        const { targetId, count, startMinutes } = schedule.data;
        const conflict = await savedScheduleConflict(tx,checkout.userId,undefined,schedule.data);
        if (conflict) {
          await tx.notification.createMany({skipDuplicates:true,data:[{id:"schedule-conflict:"+checkout.id,userId:checkout.userId,type:"SYSTEM",title:"Review your paper schedule",body:conflict,href:"/app/dream-book"}]});
        } else await tx.candidateExamTarget.updateMany({
          where: { id: targetId, userId: checkout.userId, active: true },
          data: { dailyPaperCount: count, dailyStartMinutes: startMinutes },
        });
      }
    }
    await tx.billingCharge.upsert({
      where: { id: payment.id },
      create: {
        id: payment.id,
        checkoutId: checkout.id,
        amountPaise: payment.amount,
        refundedPaise: refunded,
        paidAt,
        cycleEnd,
      },
      update: { refundedPaise: refunded },
    });
  });
}
