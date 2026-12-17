import { prisma } from "@/server/db";
import type { Prisma } from "@/generated/prisma/client";
import { chronological } from "@/shared/learner-feedback";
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

// Read submissions and replies independently so a reply to a much older
// question is delivered at the end of the conversation without loading it all.
export async function conversationPage(where: Prisma.HelpRequestWhereInput, limit: number, before?: string, cutoff?: Date): Promise<FeedbackHistory | null> {
  const replyCursor = before?.startsWith("reply:");
  const anchor = before ? await prisma.helpRequest.findFirst({
    where: { ...where, id: replyCursor ? before.slice(6) : before },
    select: { id: true, createdAt: true, respondedAt: true },
  }) : null;
  const time = replyCursor ? anchor?.respondedAt : anchor?.createdAt;
  if (before && (!anchor || !time)) return null;

  // Equal timestamps sort by question first, then team reply, then ID.
  function range(reply: boolean): Prisma.HelpRequestWhereInput[] {
    const field = reply ? "respondedAt" : "createdAt";
    const filters: Prisma.HelpRequestWhereInput[] = [];
    if (cutoff) filters.push({ [field]: { gte: cutoff } });
    if (time && anchor) {
      if (reply === replyCursor) filters.push({ OR: [
        { [field]: { lt: time } }, { [field]: time, id: { lt: anchor.id } },
      ] });
      else filters.push({ [field]: reply ? { lt: time } : { lte: time } });
    }
    return filters;
  }
  const [questions, answers] = await Promise.all([
    prisma.helpRequest.findMany({
      where: { ...where, AND: range(false) }, select: feedbackMessageSelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: limit + 1,
    }),
    prisma.helpRequest.findMany({
      where: { ...where, response: { not: null }, respondedAt: { not: null }, AND: range(true) },
      select: { ...feedbackMessageSelect, respondedAt: true },
      orderBy: [{ respondedAt: "desc" }, { id: "desc" }], take: limit + 1,
    }),
  ]);
  const events = questions.map(feedbackMessage);
  for (const row of answers) {
    if (!row.respondedAt || !row.response) continue;
    const expired = cutoff && row.createdAt < cutoff;
    events.push({
      ...feedbackMessage(row), replyAt: row.respondedAt.toISOString(), autoReply: null,
      ...(expired ? { message: "", images: [] } : {}),
    });
  }
  events.sort(chronological);
  return { messages: events.slice(-limit), hasOlder: events.length > limit };
}

export async function feedbackHistory(userId: string, before?: string): Promise<FeedbackHistory> {
  return await conversationPage({ userId, OR: [{ category: null }, { category: { not: "EVA_SUPPORT" } }] }, 20, before)
    ?? { messages: [], hasOlder: false };
}
