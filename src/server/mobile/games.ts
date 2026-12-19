import { z } from "zod";
import {
  brainStreak,
  gameLevels,
  brainGames,
  isGame,
  isGameLevel,
} from "@/shared/brain-games";
import { activityPrices } from "@/shared/activity-prices";
import { inGameBundle } from "@/shared/skill-catalogue";
import { prisma } from "../db";
import { evaRevision } from "../ai/eva-policy";
import { startChallenge, playChallenge } from "../actions/studio-brain";
import {
  brainDay,
  challengeItems,
  dailyChallenge,
} from "../platform/studio-brain";
import { dailyGame, reviewDailyGame } from "../platform/daily-games";
import { startGame, finishGame } from "../actions/brain-games";
import { latestRetry, purchaseRetry } from "../platform/brain-retry";
import { StudyMessage } from "../platform/public-message";
import { hasBrainPro } from "../platform/pro";
import { formAction, formOf } from "./assessment";
import type { Data } from "./student";

export async function games(userId: string, op: string, data: Data) {
  const day = await brainDay(userId);
  if (data.game === "challenge") return challenge(userId, day, op, data);
  const [pro, charges, results, retries] = await Promise.all([
    hasBrainPro(userId),
    prisma.activityCharge.findMany({
      where: { userId, operation: { startsWith: "game/" + day + "/" } },
      select: { operation: true, gameDifficulty: true },
    }),
    prisma.brainGameResult.findMany({
      where: { userId, day },
      select: { game: true },
    }),
    prisma.brainRetry.findMany({
      where: { userId, day },
      orderBy: { attempt: "desc" },
      select: { game: true, attempt: true, finishedAt: true },
    }),
  ]);
  const list = brainGames
    .filter((g) => pro || !inGameBundle(g.id))
    .map((g) => {
      const charge = charges.find(
        (c) => c.operation === "game/" + day + "/" + g.id,
      );
      const last = retries.find((r) => r.game === g.id);
      const done = last
        ? !!last.finishedAt
        : results.some((r) => r.game === g.id);
      const retry = done ? (last?.attempt ?? 0) + 1 : (last?.attempt ?? 0);
      const resume = !!charge && !done;
      const level = isGameLevel(charge?.gameDifficulty)
        ? charge.gameDifficulty
        : "Easy";
      return {
        ...g,
        done,
        resume,
        retry,
        level,
        pro: inGameBundle(g.id),
        cost: resume || inGameBundle(g.id) ? 0 : activityPrices.game,
      };
    });
  if (op === "games")
    return {
      day,
      list,
      ...(data.includeChallenge === true
        ? await challenge(userId, day, op, data)
        : {}),
    };
  const game = data.game;
  const entry = list.find((g) => g.id === game);
  if (!entry || !isGame(game) || data.day !== day || data.retry !== entry.retry)
    throw new StudyMessage("Refresh Brain Studio for today’s games.");
  if (op === "play") {
    if (data.cost !== entry.cost)
      throw new StudyMessage("Refresh to check the cost.");
    const difficulty =
      entry.resume || entry.done
        ? entry.level
        : isGameLevel(data.level)
          ? data.level
          : "Easy";
    if (entry.done) await purchaseRetry({ userId, day, game }, entry.retry);
    else if (!entry.resume) {
      const message = await formAction(() =>
        startGame("", formOf({ game, day, difficulty })),
      );
      if (typeof message === "string" && message)
        throw new StudyMessage(message);
    }
    return { puzzle: dailyGame(day, game, difficulty).puzzle };
  }
  if (!entry.resume) throw new StudyMessage("Start the round first.");
  const form = formOf({ day, game, retry: entry.retry });
  z.array(z.string().max(12000))
    .max(100)
    .parse(data.answers)
    .forEach((a, i) => form.set("answer" + i, a));
  const review = reviewDailyGame(day, game, form, entry.level);
  if (!review) throw new StudyMessage("Complete the puzzle before saving.");
  const message = await finishGame("", form);
  if (message && message !== "Your first submission is saved.")
    throw new StudyMessage(message);
  return { review };
}

async function challenge(userId: string, day: string, op: string, data: Data) {
  const key = { userId, day };
  const board = { ...key, game: "challenge" };
  const [session, last] = await Promise.all([
    prisma.brainSession.findUnique({ where: { userId_day: key } }),
    latestRetry(board),
  ]);
  const done = last ? !!last.finishedAt : !!session?.finishedAt;
  const resume = !!session?.startedAt && !done;
  const retry = (last?.attempt ?? 0) + (done ? 1 : 0);
  const cost = resume || (!retry && evaRevision()) ? 0 : activityPrices.game;
  const level = gameLevels[(session?.difficulty ?? 1) - 1];
  if (op === "games") {
    const [rounds, sessions, freezes] = await Promise.all([
      prisma.brainGameResult.groupBy({ by: ["day"], where: { userId } }),
      prisma.brainSession.findMany({
        where: { userId, finishedAt: { not: null } },
        select: { day: true },
      }),
      prisma.brainFreeze.findMany({ where: { userId }, select: { day: true } }),
    ]);
    const streak = brainStreak(
      new Set([...rounds, ...sessions, ...freezes].map((r) => r.day)),
      day,
    );
    return {
      streak,
      challenge: {
        id: "challenge",
        category: session?.kind ?? "Brain Studio",
        title: "Daily challenge",
        detail: "Answer three short questions.",
        instructions:
          "In a memory round, study the words for eight seconds before answering.",
        pro: false,
        done,
        resume,
        retry,
        cost,
        level,
      },
    };
  }
  if (data.day !== day || data.retry !== retry)
    throw new StudyMessage("Reload today’s challenge to continue.");
  if (op === "play") {
    if (data.cost !== cost)
      throw new StudyMessage("Refresh to check the challenge cost.");
    if (done) await purchaseRetry(board, retry);
    else if (!resume) {
      const message = await formAction(() =>
        startChallenge("", formOf({ day, difficulty: data.level })),
      );
      if (typeof message === "string" && message)
        throw new StudyMessage(message);
    }
    const started = await dailyChallenge(userId);
    if (started.day !== day || !started.startedAt)
      throw new StudyMessage("Reload today’s challenge.");
    const items = challengeItems(started);
    const study = items[0].study;
    return {
      puzzle: {
        prompt: study
          ? "Remember the words in order."
          : "Choose an answer for each question.",
        cells: study ? study.split(" · ") : [],
        columns: 2,
        recall: !!study,
        labels: items.map((i) => i.prompt),
        choices: items.map((i) => i.choices),
      },
    };
  }
  if (!resume || op !== "finish")
    throw new StudyMessage("Start the challenge first.");
  const form = formOf({ day, retry });
  z.array(z.string().max(100))
    .length(3)
    .parse(data.answers)
    .forEach((v, i) => form.set("answer" + i, v));
  const issue = await playChallenge("", form);
  if (issue) throw new StudyMessage(issue);
  const saved = retry
    ? await latestRetry(board)
    : await prisma.brainSession.findUnique({ where: { userId_day: key } });
  if (
    !saved?.finishedAt ||
    !saved.answerReview ||
    ("attempt" in saved && saved.attempt !== retry)
  )
    throw new StudyMessage("Refresh to see your last challenge.");
  return { review: saved.answerReview };
}
