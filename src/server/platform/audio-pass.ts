import { prisma } from "@/server/db";

import type { Prisma } from "@/generated/prisma/client";

export async function hasPublishedBrainAudio(db: Prisma.TransactionClient = prisma) {
  return Boolean(await db.studioRecording.findFirst({
    where: { published: true, url: { not: "" } }, select: { id: true },
  }));
}

export async function audioAvailability(userId: string, db: Prisma.TransactionClient = prisma) {
  const [published, learner] = await Promise.all([
    hasPublishedBrainAudio(db),
    db.user.findUnique({ where: { id: userId }, select: { emptyAudioPreview: true } }),
  ]);
  return { empty: !published, canBuy: Boolean(published || learner?.emptyAudioPreview) };
}

export function activeAudioPass(userId: string, now = new Date()) {
  return { userId, start: { lte: now }, end: { gt: now } };
}

export function getAudioPass(userId: string) {
  return prisma.audioPass.findFirst({
    where: activeAudioPass(userId),
    select: { end: true },
    orderBy: { end: "desc" },
  });
}

// Keep the anniversary time, clamping the day for shorter months.
export function audioPassEnd(start: Date) {
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 2, 0);
  end.setUTCDate(Math.min(start.getUTCDate(), end.getUTCDate()));
  return end;
}
