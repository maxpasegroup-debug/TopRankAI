"use server";
import { gameBundleOperation, gameBundlePrice, inGameBundle } from "@/shared/skill-catalogue";
import { publicMessage, StudyMessage } from "@/server/platform/public-message";
import {activityPrices} from "@/shared/activity-prices";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/server/db";
import { isGame, isGameLevel, offsetDay } from "@/shared/brain-games";
import { brainDay } from "@/server/platform/studio-brain";
import { purchaseRetry, finishRetry } from "@/server/platform/brain-retry";
import { reviewDailyGame } from "@/server/platform/daily-games";
import { hasBrainPro } from "@/server/platform/pro";
import { requireStudyUser } from "@/server/platform/study-access";
import {
  balance,
  chargeActivity,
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
    if (inGameBundle(game) && !await hasBrainPro(user.id, tx)) {
      throw new StudyMessage("The Brain Studio collection requires Pro.");
    }
    const operation = "game/"+day+"/"+game;
    if (await tx.brainGameResult.count({where:{userId:user.id, day, game}}) ||
        await tx.activityCharge.findUnique({where:{userId_operation:{userId:user.id,operation}}})) return;
    if (inGameBundle(game)) {
      if (form.get("roundPrice") !== String(activityPrices.game))
        throw new StudyMessage("Refresh to confirm the current round price.");
      const owned = await tx.activityCharge.findUnique({where:{userId_operation:{userId:user.id,operation:gameBundleOperation}}});
      if (!owned) {
        if (form.get("bundlePrice") !== String(gameBundlePrice)) throw new StudyMessage(`Preview the collection and confirm its ${gameBundlePrice}-credit unlock first.`);
        await chargeActivity(tx,user.id,gameBundleOperation,gameBundlePrice);
      }
    }
    await chargeActivity(tx,user.id,operation,activityPrices.game,{gameDifficulty:difficulty});
  }); } catch(error) {return publicMessage(error, "The game could not be opened.")}
  revalidatePath("/app","layout");
  redirect("/app/brain/games/" + game);
}
export async function retryGame(_: string, form: FormData) {
  const { id: userId } = await requireStudyUser();
  const day = await brainDay(userId);
  const game = form.get("game");
  const attempt = Number(form.get("attempt"));
  if (day !== form.get("day") || (!isGame(game) && game !== "challenge") ||
      !Number.isSafeInteger(attempt) || attempt <= 0 || form.get("price") !== String(activityPrices.game))
    return "Refresh today’s result to confirm the retry price.";
  try {
    await purchaseRetry({ userId, day, game }, attempt);
  } catch (error) {
    return publicMessage(error, "Couldn’t start a retry. Refresh to check your round.");
  }
  revalidatePath("/app", "layout");
  redirect(game === "challenge" ? "/app/brain?view=challenge" : "/app/brain/games/" + game);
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
  const attempt = Number(form.get("retry") ?? 0);
  if (!Number.isSafeInteger(attempt) || attempt < 0) return "Reload today’s round.";
  if (attempt) {
    const finished = await finishRetry({ userId: user.id, day, game }, attempt, answerReview);
    if (!finished) return "That retry is no longer active. Reload the board.";
    revalidatePath("/app/brain", "layout");
    return "";
  }
  const saved = await prisma.$transaction(async (tx) => {
    await lockAccount(tx, user.id);
    if (inGameBundle(game) && !await hasBrainPro(user.id, tx)) return false;
    await tx.brainGameResult.upsert({
      where: { userId_day_game: { userId: user.id, day, game } },
      update: {},
      create: { userId: user.id, day, game, answerReview },
    });
    return true;
  });
  if (!saved) return "The Brain Studio collection requires Pro.";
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
