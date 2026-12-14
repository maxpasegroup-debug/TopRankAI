"use server";

import { requireAuth } from "@/server/auth/session";
import { revalidatePath } from "next/cache";
import { prisma } from "@/server/db";

export async function dismissWorkspaceTour() {
  const user = await requireAuth();
  await prisma.studentProfile.updateMany({ where: { userId: user.id, welcomeTourPending: true }, data: { welcomeTourPending: false } });
  revalidatePath("/app", "layout");
}

export async function dismissWelcomePlans() {
  const user = await requireAuth();
  await prisma.studentProfile.updateMany({
    where: { userId: user.id, welcomePlansPending: true },
    data: { welcomePlansPending: false },
  });
}
