import { prisma } from "@/server/db";
import type { FeedbackCategory, FeedbackHistory, FeedbackMessage } from "@/shared/learner-feedback";

export const feedbackMessageSelect = {
  id: true, category: true, subject: true, autoReply: true, response: true, message: true, createdAt: true,
  images: { orderBy: { position: "asc" }, select: { id: true } },
} as const;

export function feedbackMessage(row: {
  id: string; category: FeedbackCategory | null; subject: string; autoReply?: string | null; response: string | null;
  message: string; createdAt: Date; images: { id: string }[];
}): FeedbackMessage {
  return { id: row.id, category: row.category, subject: row.subject, autoReply: row.autoReply, response: row.response, message: row.message, createdAt: row.createdAt.toISOString(),
    images: row.images.map(({ id }) => ({ id })) };
}

export async function feedbackHistory(userId: string, before?: string): Promise<FeedbackHistory> {
  const where = { userId, OR: [{ category: null }, {category: {not: "EVA_SUPPORT" as const}}] };
  const anchor = before ? await prisma.helpRequest.findFirst({
    where: { ...where, id: before }, select: { id: true, createdAt: true },
  }) : null;
  if (before && !anchor) return { messages: [], hasOlder: false };
  const limit = 20;
  const rows = await prisma.helpRequest.findMany({
    where: { ...where, ...(anchor && { AND: [{ OR: [
      { createdAt: { lt: anchor.createdAt } }, { createdAt: anchor.createdAt, id: { lt: anchor.id } },
    ] }] }) },
    select: feedbackMessageSelect, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: limit + 1,
  });
  return { messages: rows.slice(0, limit).reverse().map(feedbackMessage), hasOlder: rows.length > limit };
}
