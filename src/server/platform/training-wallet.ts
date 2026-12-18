import { insufficientCredits } from "@/shared/activity-prices";
import { randomUUID } from "node:crypto";
import { rewardsWallet } from "./studio-rewards";
import { TrainingAllowanceError } from "./ai-quota";
import { prisma } from "@/server/db";
import type { Prisma } from "@/generated/prisma/client";
import { renewalEnd } from "@/shared/subscriptions";
import { isTrainingPlan } from "@/shared/training-wallet";

type Stored = {
  features: Prisma.JsonValue;
  endsAt: Date | null;
  plan: string;
  status: string;
};
export function featureObject(value?: Prisma.JsonValue): Prisma.JsonObject {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  if (typeof value.annualAnchor !== "string" || typeof value.monthlyAllowance !== "number") return value;
  const anchor = new Date(value.annualAnchor), now = new Date();
  if (!Number.isFinite(+anchor) || now < anchor || now >= renewalEnd(anchor, 12)) return value;
  let period = (now.getUTCFullYear() - anchor.getUTCFullYear()) * 12 + now.getUTCMonth() - anchor.getUTCMonth();
  if (now < renewalEnd(anchor, period)) period--;
  return period > Number(value.annualPeriod ?? 0) ? {...value, annualPeriod:period, monthlyCredits:value.monthlyAllowance} : value;
}
export function allowanceEnd(sub: Stored) {
  const features = featureObject(sub.features);
  if (sub.endsAt && typeof features.annualAnchor === "string") {
    const boundary = renewalEnd(new Date(features.annualAnchor), Number(features.annualPeriod ?? 0) + 1);
    if (Number.isFinite(+boundary) && boundary < sub.endsAt) return boundary;
  }
  return sub.endsAt;
}
function amount(value: Prisma.JsonValue | undefined) {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0
    ? value
    : 0;
}
export function balance(sub: Stored | null) {
  const data = featureObject(sub?.features);
  const current =
    !!sub &&
    isTrainingPlan(sub.plan) &&
    sub.status === "ACTIVE" &&
    !!sub.endsAt &&
    sub.endsAt > new Date();
  return {
    monthly: current ? amount(data.monthlyCredits) : 0,
    extra: amount(data.extraCredits),
    current,
  };
}
export async function lockAccount(
  tx: Prisma.TransactionClient,
  userId: string,
) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
}

// Reserve before starting a generation so simultaneous requests cannot overspend.
export async function reserveCredit(userId: string) {
  return prisma.$transaction(async (tx) => {
    await lockAccount(tx, userId);
    const sub = await tx.subscription.findUnique({ where: { userId } });
    const wallet = balance(sub);
    if (!sub) return null;
    if (!wallet.monthly) {
      const earned = await rewardsWallet(userId, tx);
      if (earned.available > 0) {
        const award = earned.rows
          .filter((row) => row.available > 0)
          .sort((a, b) => +a.end - +b.end)[0];
        const use = await tx.rewardUse.create({
          data: {
            chargeId: award.id,
            operation: randomUUID(),
            userId,
            amount: 1,
          },
        });
        return { bucket: "earnedCredits" as const, useId: use.id };
      }
    }
    if (!wallet.monthly && !wallet.extra)
      throw new TrainingAllowanceError(
        insufficientCredits(0,1,wallet.current),
      );
    const bucket: "monthlyCredits" | "extraCredits" = wallet.monthly
      ? "monthlyCredits"
      : "extraCredits";
    await tx.subscription.update({
      where: { userId },
      data: {
        features: {
          ...featureObject(sub.features),
          [bucket]: (wallet.monthly || wallet.extra) - 1,
        },
      },
    });
    return { bucket, cycle: allowanceEnd(sub)?.getTime() } as const;
  });
}
export async function refundCredit(
  userId: string,
  debit: Awaited<ReturnType<typeof reserveCredit>>,
) {
  if (!debit) return;
  await prisma.$transaction(async (tx) => {
    await lockAccount(tx, userId);
    const sub = await tx.subscription.findUnique({ where: { userId } });
    if (debit.bucket === "earnedCredits") {
      await tx.rewardUse.deleteMany({ where: { id: debit.useId, userId } });
      return;
    }
    if (
      !sub ||
      (debit.bucket === "monthlyCredits" &&
        allowanceEnd(sub)?.getTime() !== debit.cycle)
    )
      return;
    const data = featureObject(sub.features);
    const stored = data[debit.bucket];
    const remaining =
      typeof stored === "number" && Number.isSafeInteger(stored) ? stored : 0;
    await tx.subscription.update({
      where: { userId },
      data: {
        features: { ...data, [debit.bucket]: remaining + 1 },
      },
    });
  });
}

async function activityFunding(tx: Prisma.TransactionClient, userId:string, cost:number) {
  const sub=await tx.subscription.findUnique({where:{userId}}), wallet=balance(sub);
  const monthly=Math.min(cost,wallet.monthly), remainder=cost-monthly;
  const earned=remainder ? await rewardsWallet(userId,tx) : null;
  if (!sub || wallet.extra+(earned?.available??0)<remainder)
    throw new TrainingAllowanceError(insufficientCredits(wallet.monthly+wallet.extra+(earned?.available??0),cost,wallet.current));
  return {sub, wallet, monthly, remainder, earned};
}

export async function checkActivityBalance(tx: Prisma.TransactionClient, userId:string, cost:number) {
  await activityFunding(tx,userId,cost);
}

/** The caller holds the user row lock and commits the activity in this same transaction. */
export async function chargeActivity(tx: Prisma.TransactionClient, userId:string, operation:string, cost:number,
  details?:{prompt:string;reply:string;examId:string;threadId?:string|null} | {gameDifficulty: import("@/shared/brain-games").GameLevel}) {
  const key = {userId_operation:{userId,operation}};
  if (await tx.activityCharge.findUnique({where:key})) return;
  const { sub, wallet, monthly, remainder, earned } = await activityFunding(tx,userId,cost);
  let needed=remainder;
  for(const award of (earned?.rows??[]).filter(r=>r.available>0).sort((a,b)=>+a.end-+b.end)){
    const amount=Math.min(needed,award.available); if (!amount) break;
    await tx.rewardUse.create({data:{userId,chargeId:award.id,operation,amount}}); needed-=amount;
  }
  await tx.subscription.update({where:{userId},data:{features:{...featureObject(sub.features),monthlyCredits:wallet.monthly-monthly,extraCredits:wallet.extra-needed}}});
  await tx.activityCharge.create({data:{userId,operation,cost,...details}});
  return { monthly, purchased: needed, earned: remainder - needed, cycle: allowanceEnd(sub)?.toISOString() };
}

/** Settle under the same account lock as delivery or cancellation. Legacy papers have no reservation. */
export async function settlePreparation(tx: Prisma.TransactionClient, userId: string, key: string, finalCost: number, state: "delivered" | "refunded") {
  const operation = "prepare/" + key;
  const where = { userId_operation: { userId, operation } };
  const receipt = await tx.activityCharge.findUnique({ where });
  if (!receipt) return false;
  if (receipt.paperState !== "pending") {
    if (state === "delivered" && receipt.paperState === "refunded") throw new Error("This preparation was cancelled.");
    return false;
  }
  const confirmed=featureObject(receipt.paperDebit).confirmedCost;
  if(typeof confirmed==="number"){
    if(state==="delivered"){
      if(!Number.isSafeInteger(confirmed) || confirmed<=0) throw new Error("Invalid confirmed price");
      const funding=await chargeActivity(tx,userId,"exam/"+key,confirmed);
      if(!funding)throw new Error("Missing bank paper debit");
      await tx.activityCharge.update({where,data:{paperDebit:{...featureObject(receipt.paperDebit),...funding,cycle:funding.cycle??null}}});
    }
    await tx.activityCharge.update({where,data:{paperState:state}});
    return true;
  }
  const cost = Math.min(receipt.cost, finalCost);
  let refund = receipt.cost - cost;
  if (refund) {
    const debit = featureObject(receipt.paperDebit);
    const sub = await tx.subscription.findUniqueOrThrow({ where: { userId } });
    const features = featureObject(sub.features);
    let purchased = Math.min(refund, amount(debit.purchased));
    refund -= purchased;
    if (refund && amount(debit.earned)) {
      const uses = await tx.rewardUse.findMany({ where: { userId, operation }, orderBy: { id: "desc" } });
      for (const use of uses) {
        const returned = Math.min(refund, use.amount);
        if (returned === use.amount) await tx.rewardUse.delete({ where: { id: use.id } });
        else await tx.rewardUse.update({ where: { id: use.id }, data: { amount: use.amount - returned } });
        refund -= returned;
        if (!refund) break;
      }
    }
    const monthly = balance(sub).current && allowanceEnd(sub)?.toISOString() === debit.cycle ? refund : 0;
    purchased += refund - monthly;
    await tx.subscription.update({ where: { userId }, data: { features: { ...features,
      monthlyCredits: amount(features.monthlyCredits) + monthly, extraCredits: amount(features.extraCredits) + purchased } } });
  }
  await tx.activityCharge.update({ where, data: { paperState: state, cost } });
  return true;
}
