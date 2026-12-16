"use server";
import { savedScheduleConflict } from "@/server/platform/schedule-conflicts";
import { StudyMessage } from "@/server/platform/public-message";
import { walletPurchase } from "@/shared/wallet-purchase";
import { revalidatePath } from "next/cache";
import { prisma } from "@/server/db";
import { requireAuth } from "@/server/auth/session";
import { packQuote, membershipQuote, trainingPlans } from "@/shared/training-wallet";
import {
  balance,
  featureObject,
  lockAccount,
} from "@/server/platform/training-wallet";
import { renewalEnd } from "@/shared/subscriptions";

export async function buyTrainingDemo(raw: unknown) {
  if (process.env.NODE_ENV === "production") return { ok: false, message: "Demo purchases are closed." };
  const user = await requireAuth();
  if (user.role !== "CANDIDATE" && user.role !== "STUDENT") {
    return { ok: false, message: "Sign in to a student workspace to use the wallet." };
  }
  const parsed = walletPurchase.safeParse(raw);
  if (!parsed.success)
    return { ok: false, message: "Check your selection and try again." };
  const order = parsed.data;
  const quote =
    order.kind === "plan" ? membershipQuote(order.plan, order.credits, order.months) : packQuote(order.counts);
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
      if (order.kind === "pack" && !wallet.current) throw new Error("Activate Standard or Pro before adding credits.");
      const features = featureObject(sub?.features);
      const start = new Date();
      const end = order.kind === "plan" ? renewalEnd(start, order.months) : null;
      const demoSwitch = order.kind === "plan" && sub?.plan === order.plan && order.switchAt &&
        order.switchAt === sub.endsAt?.toISOString() && order.months !== (typeof features.annualAnchor === "string" ? 12 : 1);
      if (order.kind === "plan" && (sub?.plan === order.plan || sub?.plan === "PRO_MONTHLY") && wallet.current && !demoSwitch)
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
                annualAnchor: order.months === 12 ? start.toISOString() : null,
                annualPeriod: 0, monthlyAllowance: quote.credits,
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
        const conflict=await savedScheduleConflict(tx,user.id,undefined,{targetId,count,startMinutes});
        if(conflict) throw new StudyMessage(conflict);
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
      message: error instanceof StudyMessage ? msg : [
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
