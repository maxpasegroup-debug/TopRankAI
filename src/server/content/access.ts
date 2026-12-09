import { prisma } from "@/server/db";
import type { Prisma } from "@/generated/prisma/client";
import { getCurrentUser, type AuthUser } from "@/server/auth/session";
import { AuthorizationApiError } from "@/server/api/errors";
import { isTrainingPlan } from "@/shared/training-wallet";

export async function requireResourceAccess(kind: "MOCK" | "LESSON", resourceId: string, viewer?: AuthUser | null, db: Prisma.TransactionClient = prisma) {
  const paid = await db.paidResource.findUnique({where:{kind_resourceId:{kind,resourceId}}});
  if (!paid) return;
  const user = viewer === undefined ? await getCurrentUser() : viewer;
  if (user?.role === "PLATFORM_ADMIN") return;
  const sub = user && await db.subscription.findUnique({where:{userId:user.id}});
  if (!sub || sub.status !== "ACTIVE" || !isTrainingPlan(sub.plan) || !sub.endsAt || sub.endsAt <= new Date()) {
    throw new AuthorizationApiError("This material requires a current training subscription");
  }
}
