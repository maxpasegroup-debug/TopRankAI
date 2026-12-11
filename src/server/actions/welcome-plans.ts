"use server";

import { requireAuth } from "@/server/auth/session";
import { prisma } from "@/server/db";

export async function dismissWelcomePlans() {
  const user = await requireAuth();
  await prisma.studentProfile.updateMany({
    where: { userId: user.id, welcomePlansPending: true },
    data: { welcomePlansPending: false },
  });
}
