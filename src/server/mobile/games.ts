import { z } from "zod";
import { brainGames, isGame, isGameLevel } from "@/shared/brain-games";
import { activityPrices } from "@/shared/activity-prices";
import { inGameBundle } from "@/shared/skill-catalogue";
import { prisma } from "../db";
import { brainDay } from "../platform/studio-brain";
import { dailyGame, reviewDailyGame } from "../platform/daily-games";
import { startGame, finishGame } from "../actions/brain-games";
import { purchaseRetry } from "../platform/brain-retry";
import { StudyMessage } from "../platform/public-message";
import { hasBrainPro } from "../platform/pro";
import { formAction, formOf } from "./assessment";
import type { Data } from "./student";

export async function games(userId: string, op: string, data: Data) {
  const day = await brainDay(userId);
  const [pro, charges, results, retries] = await Promise.all([
    hasBrainPro(userId),
    prisma.activityCharge.findMany({
      where: { userId, operation: { startsWith: "game/" + day + "/" } },
      select: { operation: true, gameDifficulty: true },
    }),
    prisma.brainGameResult.findMany({ where: { userId, day }, select: { game: true } }),
    prisma.brainRetry.findMany({
      where: { userId, day },
      orderBy: { attempt: "desc" },
      select: { game: true, attempt: true, finishedAt: true },
    }),
  ]);
  const list = brainGames
    .filter((g) => pro || !inGameBundle(g.id))
    .map((g) => {
      const charge = charges.find((c) => c.operation === "game/" + day + "/" + g.id);
      const last = retries.find((r) => r.game === g.id);
      const done = last ? !!last.finishedAt : results.some((r) => r.game === g.id);
      const retry = done ? (last?.attempt ?? 0) + 1 : (last?.attempt ?? 0);
      const resume = !!charge && !done;
      const level = isGameLevel(charge?.gameDifficulty) ? charge.gameDifficulty : "Easy";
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
  if (op === "games") return { day, list };
  const game = data.game;
  const entry = list.find((g) => g.id === game);
  if (!entry || !isGame(game) || data.day !== day || data.retry !== entry.retry)
    throw new StudyMessage("Refresh Brain Studio for today’s games.");
  if (op === "play") {
    if (data.cost !== entry.cost) throw new StudyMessage("Refresh to check the cost.");
    const difficulty =
      entry.resume || entry.done ? entry.level : isGameLevel(data.level) ? data.level : "Easy";
    if (entry.done) await purchaseRetry({ userId, day, game }, entry.retry);
    else if (!entry.resume) {
      const message = await formAction(() => startGame("", formOf({ game, day, difficulty })));
      if (typeof message === "string" && message) throw new StudyMessage(message);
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
  if (message && message !== "Your first submission is saved.") throw new StudyMessage(message);
  return { review };
}
