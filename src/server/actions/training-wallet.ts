"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/server/db";
import { requireAuth } from "@/server/auth/session";
import { packQuote, trainingPlans } from "@/shared/training-wallet";
import {
  balance,
  featureObject,
  lockAccount,
} from "@/server/platform/training-wallet";
import { renewalEnd } from "@/shared/subscriptions";

const purchase = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("plan"),
    id: z.uuid(),
    plan: z.enum(["STANDARD_MONTHLY", "PRO_MONTHLY"]),
    schedule: z
      .object({
        targetId: z.string(),
        count: z.number().int().min(1).max(8),
        startMinutes: z.number().int().min(0).max(1439),
      })
      .optional(),
  }),
  z.object({
    kind: z.literal("pack"),
    id: z.uuid(),
    counts: z.array(z.number().int().min(0).max(99)).length(3),
  }),
]);
export async function buyTrainingDemo(raw: unknown) {
  const user = await requireAuth();
  if (user.role !== "CANDIDATE" && user.role !== "STUDENT") {
    return { ok: false, message: "Sign in to a student workspace to use the wallet." };
  }
  const parsed = purchase.safeParse(raw);
  if (!parsed.success)
    return { ok: false, message: "Check your selection and try again." };
  const order = parsed.data;
  const quote =
    order.kind === "plan" ? trainingPlans[order.plan] : packQuote(order.counts);
  if (!quote.credits)
    return { ok: false, message: "Select at least one pack." };
  try {
    await prisma.$transaction(async (tx) => {
      await lockAccount(tx, user.id);
      const receipt = await tx.mockPayment.findUnique({
        where: { id: order.id },
      });
      const code =
        order.kind === "plan" ? order.plan : "TOPUP_" + quote.credits;
      if (receipt) {
        if (
          receipt.status !== "SUCCESS" ||
          receipt.method !== "DEMO" ||
          receipt.userId !== user.id ||
          receipt.plan !== code ||
          receipt.amountPaise !== quote.rupees * 100
        )
          throw new Error("Please reopen checkout.");
        return;
      }
      const sub = await tx.subscription.findUnique({
        where: { userId: user.id },
      });
      const wallet = balance(sub);
      const features = featureObject(sub?.features);
      const start = new Date();
      const end = order.kind === "plan" ? renewalEnd(start, 1) : null;
      if (order.kind === "plan" && sub?.plan === order.plan && wallet.current)
        throw new Error(
          "This plan is already active. Choose a top-up to add credits.",
        );
      const data =
        order.kind === "plan"
          ? {
              plan: order.plan,
              status: "ACTIVE" as const,
              startsAt: start,
              endsAt: end,
              features: {
                ...features,
                monthlyCredits: quote.credits,
                extraCredits: wallet.extra,
              },
            }
          : {
              features: {
                ...features,
                extraCredits: wallet.extra + quote.credits,
              },
            };
      await tx.subscription.upsert({
        where: { userId: user.id },
        create: { userId: user.id, ...data },
        update: data,
      });
      if (order.kind === "plan" && order.schedule) {
        const { targetId, count, startMinutes } = order.schedule;
        const updated = await tx.candidateExamTarget.updateMany({
          where: { id: targetId, userId: user.id, active: true },
          data: { dailyPaperCount: count, dailyStartMinutes: startMinutes },
        });
        if (!updated.count) throw new Error("This exam is no longer active.");
      }
      await tx.mockPayment.create({
        data: {
          id: order.id,
          userId: user.id,
          plan: code,
          status: "SUCCESS",
          method: "DEMO",
          amountPaise: quote.rupees * 100,
          endsAt: end,
        },
      });
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    return {
      ok: false,
      message: [
        "Please reopen checkout.",
        "This exam is no longer active.",
        "This plan is already active. Choose a top-up to add credits.",
      ].includes(msg)
        ? msg
        : "Checkout could not finish. Please retry.",
    };
  }
  revalidatePath("/app", "layout");
  return {
    ok: true,
    message:
      order.kind === "pack"
        ? quote.credits + " demo credits added to your wallet."
        : trainingPlans[order.plan].name + " demo plan activated.",
  };
}
