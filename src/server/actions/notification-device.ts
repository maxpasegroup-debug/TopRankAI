"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { requireAuth, SESSION_COOKIE, hashSessionToken } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { validPushEndpoint } from "@/server/platform/push-config";

async function currentSession() {
  const user = await requireAuth();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) throw new Error("Please sign in again.");
  return prisma.session.findFirstOrThrow({ where: {
    userId: user.id, tokenHash: hashSessionToken(token), revokedAt: null, expiresAt: { gt: new Date() },
  }, select: { id: true } });
}

const subscription = z.object({
  endpoint: z.string().refine(validPushEndpoint),
  keys: z.object({ p256dh: z.string().regex(/^[\w-]{87}$/), auth: z.string().regex(/^[\w-]{22}$/) }),
});

export async function enablePush(input: unknown) {
  const data = subscription.parse(input);
  const session = await currentSession();
  await prisma.$transaction(async tx => {
    const old = await tx.pushDevice.findUnique({ where: { endpoint: data.endpoint } });
    if (old && (old.auth !== data.keys.auth || old.p256dh !== data.keys.p256dh)) throw new Error("Re-enable browser alerts.");
    if (old?.sessionId !== session.id) {
      await tx.pushDevice.deleteMany({ where: { endpoint: data.endpoint } });
      await tx.pushDevice.create({ data: { endpoint: data.endpoint, sessionId: session.id, ...data.keys } });
    }
  });
}

export async function disablePush(endpoint: string) {
  const session = await currentSession();
  await prisma.pushDevice.deleteMany({ where: { endpoint, sessionId: session.id } });
}
