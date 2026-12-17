"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { inboxCategories } from "@/shared/learner-feedback";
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

const inboxChange = z.object({
  category: z.enum(inboxCategories).optional(),
  restore: z.boolean(),
  selection: z.discriminatedUnion("mode", [
    z.object({ mode: z.literal("selected"), ids: z.array(z.string().min(1).max(100)).min(1).max(25) }),
    z.object({ mode: z.literal("all"), through: z.iso.datetime() }),
  ]),
});

export async function changeInbox(input: z.infer<typeof inboxChange>) {
  await requireRole(["PLATFORM_ADMIN"]);
  const { category, restore, selection } = inboxChange.parse(input);
  const result = await prisma.helpRequest.updateMany({
    where: {
      category: category ?? { not: null },
      adminClearedAt: restore ? { not: null } : null,
      ...(selection.mode === "selected"
        ? { id: { in: selection.ids } }
        : { createdAt: { lte: new Date(selection.through) } }),
    },
    data: { adminClearedAt: restore ? null : new Date() },
  });
  revalidatePath("/admin/feedback");
  return result.count;
}
