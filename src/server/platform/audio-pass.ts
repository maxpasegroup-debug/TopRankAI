import { prisma } from "@/server/db";

import type { Prisma } from "@/generated/prisma/client";

export async function hasPublishedBrainAudio(db: Prisma.TransactionClient = prisma) {
  return Boolean(await db.studioRecording.findFirst({
    where: { published: true, url: { not: "" } }, select: { id: true },
  }));
}
