import { prisma } from "@/server/db";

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
