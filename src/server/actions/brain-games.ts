"use server";
import {activityPrices} from "@/shared/activity-prices";
import {chargeActivity} from "@/server/platform/training-wallet";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/server/db";
import { isGame, offsetDay } from "@/shared/brain-games";
import { brainDay } from "@/server/platform/studio-brain";
import { dailyGame } from "@/server/platform/daily-games";
import { requireStudyUser } from "@/server/platform/study-access";
import {
  balance,
  lockAccount,
  featureObject,
} from "@/server/platform/training-wallet";
import { rewardsWallet } from "@/server/platform/studio-rewards";
export async function startGame(_:string,form:FormData) {
  const user=await requireStudyUser(),day=await brainDay(user.id), game=form.get("game");
  if(day!==form.get("day")||!isGame(game))return "Reload to see today’s game.";
  try { await prisma.$transaction(async tx=>{
    await lockAccount(tx,user.id);
    if (!await tx.brainGameResult.count({where:{userId:user.id, day, game}}))
      await chargeActivity(tx,user.id,"game/"+day+"/"+game,activityPrices.game);
  }); } catch(error) {return error instanceof Error?error.message:"The game could not be opened."}
  revalidatePath("/app","layout");return "";
}
export async function finishGame(_: string, form: FormData) {
  const user = await requireStudyUser(),
    day = await brainDay(user.id),
    game = form.get("game");
  if (day !== form.get("day") || !isGame(game))
    return "A new day has started. Reload your games.";
  if (!await prisma.activityCharge.count({where:{userId:user.id,operation:"game/"+day+"/"+game}})) return "Start today’s game first.";
  const { answers } = dailyGame(day, game);
  if (
    !answers.every(
      (a, i) =>
        a.toLowerCase() ===
        String(form.get("answer" + i) ?? "")
          .trim()
          .toLowerCase(),
    )
  )
    return "Some answers still need another look. Try again.";
  await prisma.$transaction(async (tx) => {
    await lockAccount(tx, user.id);
    await tx.brainGameResult.upsert({
      where: { userId_day_game: { userId: user.id, day, game } },
      update: {},
      create: { userId: user.id, day, game },
    });
  });
  revalidatePath("/app/brain","layout");
  return "Solved. Your daily result is saved.";
}
export async function freezeBrainDay(_: string, form: FormData) {
  const user = await requireStudyUser(),
    userId = user.id,
    today = await brainDay(userId),
    day = offsetDay(today, -1),
    before = offsetDay(today, -2);
  if (form.get("day") !== day) return "Reload to see today’s freeze.";
  const result = await prisma.$transaction(async (tx) => {
    await lockAccount(tx, userId);
    const days = [day, before];
    const [games, old, freezes, used, sub] = await Promise.all([
      tx.brainGameResult.findMany({
        where: { userId, day: { in: days } },
        select: { day: true },
      }),
      tx.brainSession.findMany({
        where: { userId, day: { in: days }, finishedAt: { not: null } },
        select: { day: true },
      }),
      tx.brainFreeze.findMany({
        where: { userId, day: { in: days } },
        select: { day: true },
      }),
      tx.brainFreeze.count({ where: { userId, cost: 0 } }),
      tx.subscription.findUnique({ where: { userId } }),
    ]);
    const activity = new Set([...games, ...old, ...freezes].map((x) => x.day));
    if (activity.has(day)) return "Yesterday is already covered.";
    if (!activity.has(before))
      return "There was no streak to protect yesterday.";
    const cost = used < 2 ? 0 : 50;
    if (String(cost) !== form.get("cost"))
      return "The freeze price changed. Review the new price.";
    if (cost) {
      const wallet = balance(sub),
        earned = await rewardsWallet(userId, tx);
      if (
        !sub ||
        !wallet.current ||
        wallet.monthly + earned.available + wallet.extra < cost
      )
        return "You need 50 available credits to protect this day.";
      const monthly = Math.min(cost, wallet.monthly),
        rewards = Math.min(cost - monthly, earned.available);
      let left = rewards;
      for (const award of earned.rows
        .filter((r) => r.available > 0)
        .sort((a, b) => +a.end - +b.end)) {
        const amount = Math.min(left, award.available);
        if (!amount) break;
        await tx.rewardUse.create({
          data: { chargeId: award.id, operation: randomUUID(), userId, amount },
        });
        left -= amount;
      }
      await tx.subscription.update({
        where: { userId },
        data: {
          features: {
            ...featureObject(sub.features),
            monthlyCredits: wallet.monthly - monthly,
            extraCredits: wallet.extra - (cost - monthly - rewards),
          },
        },
      });
    }
    await tx.brainFreeze.create({ data: { userId, day, cost } });
    return cost
      ? "Yesterday protected for 50 credits."
      : "Yesterday protected with a free freeze.";
  });
  revalidatePath("/app/brain");
  revalidatePath("/app/subscriptions");
  return result;
}
