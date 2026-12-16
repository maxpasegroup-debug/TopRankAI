"use server";
import { gameBundleOperation, gameBundlePrice, inGameBundle } from "@/shared/skill-catalogue";
import { publicMessage, StudyMessage } from "@/server/platform/public-message";
import {activityPrices} from "@/shared/activity-prices";
import {chargeActivity} from "@/server/platform/training-wallet";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/server/db";
import { isGame, isGameLevel, offsetDay } from "@/shared/brain-games";
import { brainDay } from "@/server/platform/studio-brain";
import { reviewDailyGame } from "@/server/platform/daily-games";
import { requireStudyUser } from "@/server/platform/study-access";
import {
  balance,
  lockAccount,
  featureObject,
} from "@/server/platform/training-wallet";
import { rewardsWallet } from "@/server/platform/studio-rewards";
export async function startGame(_:string,form:FormData) {
  const user=await requireStudyUser(),day=await brainDay(user.id), game=form.get("game");
  const difficulty = form.get("difficulty") ?? "Easy";
  if (!isGameLevel(difficulty)) return "Choose an available difficulty.";
  if(day!==form.get("day")||!isGame(game))return "Reload to see today’s game.";
  try { await prisma.$transaction(async tx=>{
    await lockAccount(tx,user.id);
    const operation = "game/"+day+"/"+game;
    if (await tx.brainGameResult.count({where:{userId:user.id, day, game}}) ||
        await tx.activityCharge.findUnique({where:{userId_operation:{userId:user.id,operation}}})) return;
    if (inGameBundle(game)) {
      const owned = await tx.activityCharge.findUnique({where:{userId_operation:{userId:user.id,operation:gameBundleOperation}}});
      if (!owned) {
        if (form.get("bundlePrice") !== String(gameBundlePrice)) throw new StudyMessage("Preview the collection and confirm its 100-credit unlock first.");
        await chargeActivity(tx,user.id,gameBundleOperation,gameBundlePrice);
      }
    }
    await chargeActivity(tx,user.id,operation,inGameBundle(game)?0:activityPrices.game,{gameDifficulty:difficulty});
  }); } catch(error) {return publicMessage(error, "The game could not be opened.")}
  revalidatePath("/app","layout");
  redirect("/app/brain/games/" + game);
}
export async function finishGame(_: string, form: FormData) {
  const user = await requireStudyUser(),
    day = await brainDay(user.id),
    game = form.get("game");
  if (day !== form.get("day") || !isGame(game))
    return "A new day has started. Reload your games.";
  const purchase = await prisma.activityCharge.findUnique({
    where: { userId_operation: { userId: user.id, operation: "game/" + day + "/" + game } },
    select: { gameDifficulty: true },
  });
  if (!purchase) return "Start today’s game first.";
  const difficulty = isGameLevel(purchase.gameDifficulty) ? purchase.gameDifficulty : "Easy";
  const answerReview = reviewDailyGame(day, game, form, difficulty);
  if (!answerReview) return "Complete your selections before submitting the board.";
  await prisma.$transaction(async (tx) => {
    await lockAccount(tx, user.id);
    await tx.brainGameResult.upsert({
      where: { userId_day_game: { userId: user.id, day, game } },
      update: {},
      create: { userId: user.id, day, game, answerReview },
    });
  });
  revalidatePath("/app/brain","layout");
  return "Your first submission is saved.";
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
