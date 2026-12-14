"use server";

import { requireRole } from "@/server/auth/session";
import { prisma } from "@/server/db";

export async function readFeedback(id: string) {
  const admin = await requireRole(["PLATFORM_ADMIN"]);
  if (typeof id !== "string" || !id.length || id.length > 100) return null;
  return prisma.$transaction(async tx => {
    const where = { id, category: { not: null } };
    await tx.helpRequest.updateMany({ where: { ...where, firstReadAt: null },
      data: { firstReadById: admin.id, firstReadAt: new Date() } });
    const row = await tx.helpRequest.findFirst({ where, select: {
      message: true, firstReadAt: true, firstReadBy: { select: { name: true } },
      images: { orderBy: { position: "asc" }, select: { id: true } },
    } });
    return row && { message: row.message, images: row.images, readAt: row.firstReadAt?.toISOString(), reviewer: row.firstReadBy?.name };
  });
}
