"use server";

import { requireRole } from "@/server/auth/session";
import { prisma } from "@/server/db";

import { respondToHelp } from "@/server/operations/service";

export async function replyToFeedback(id:string, version:number, response:string) {
  const admin = await requireRole(["PLATFORM_ADMIN"]);
  return respondToHelp(admin, {id, version, response, status:"RESOLVED"});
}
export async function readFeedback(id: string) {
  const admin = await requireRole(["PLATFORM_ADMIN"]);
  if (typeof id !== "string" || !id.length || id.length > 100) return null;
  return prisma.$transaction(async tx => {
    const where = { id, category: { not: null } };
    await tx.helpRequest.updateMany({ where: { ...where, firstReadAt: null },
      data: { firstReadById: admin.id, firstReadAt: new Date() } });
    return tx.helpRequest.findFirst({ where, select: {
      message: true, autoReply: true, response: true, version: true,
      images: { orderBy: { position: "asc" }, select: { id: true } },
    } });
  });
}
