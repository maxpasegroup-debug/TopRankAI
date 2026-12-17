import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { activityPrices } from "@/shared/activity-prices";
import { inGameBundle } from "@/shared/skill-catalogue";
import { hasBrainPro } from "./pro";
import { StudyMessage } from "./public-message";
import { lockAccount, chargeActivity } from "./training-wallet";

type Board = { userId: string; day: string; game: string };

export function latestRetry(board: Board, db: Prisma.TransactionClient = prisma) {
  return db.brainRetry.findFirst({ where: board, orderBy: { attempt: "desc" } });
}

export async function purchaseRetry(board: Board, attempt: number) {
  const { userId, day, game } = board;
  return prisma.$transaction(async tx => {
    await lockAccount(tx, userId);
    if (inGameBundle(game) && !await hasBrainPro(userId, tx))
      throw new StudyMessage("The Brain Studio collection requires Pro.");
    const complete = game === "challenge"
      ? (await tx.brainSession.findUnique({ where: { userId_day: { userId, day } } }))?.finishedAt
      : await tx.brainGameResult.findUnique({ where: { userId_day_game: board }, select: { solvedAt: true } });
    if (!complete) throw new StudyMessage("Finish today’s first round before retrying.");

    // A repeated confirmation, including a stale tab, must never buy the next retry.
    const last = await latestRetry(board, tx);
    if (last && (last.attempt >= attempt || !last.finishedAt)) return;
    if (attempt !== (last?.attempt ?? 0) + 1)
      throw new StudyMessage("Refresh the result before retrying.");
    if (!inGameBundle(game)) {
      const charge = await chargeActivity(tx, userId, `retry/${day}/${game}/${attempt}`, activityPrices.game);
      if (!charge) throw new StudyMessage("Reload to check your previous retry.");
    }
    await tx.brainRetry.create({ data: { ...board, attempt } });
  });
}

export async function finishRetry(board: Board, attempt: number, answerReview: Prisma.InputJsonValue) {
  return prisma.$transaction(async tx => {
    await lockAccount(tx, board.userId);
    if (inGameBundle(board.game) && !await hasBrainPro(board.userId, tx)) return false;
    const saved = await tx.brainRetry.updateMany({
      where: { ...board, attempt, finishedAt: null },
      data: { finishedAt: new Date(), answerReview },
    });
    return saved.count === 1;
  });
}
