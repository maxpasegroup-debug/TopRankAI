import { z } from "zod";
import type { AuthUser } from "@/server/auth/session";
import {
  conversationPage,
  feedbackHistory,
} from "../platform/feedback-history";
import { submitStudentFeedback } from "../platform/submit-feedback";
import { StudyMessage } from "../platform/public-message";
import { supportLifetime, inboxCategories } from "@/shared/learner-feedback";
import type { Data } from "./student";

export async function studentSupport(
  user: AuthUser,
  op: "sendSupport" | "supportHistory",
  data: Data,
) {
  if (op === "sendSupport") {
    const input = z
      .object({
        category: z.enum(inboxCategories),
        requestKey: z.uuid(),
        message: z.string().trim().min(1).max(2000),
      })
      .parse(data);
    const form = new FormData();
    for (const [key, value] of Object.entries(input)) form.set(key, value);
    const reply = await submitStudentFeedback(
      user,
      form,
      input.category === "EVA_SUPPORT",
    );
    const result = await reply.json();
    if (!reply.ok) throw new StudyMessage(result.message);
    return result.entry;
  }
  const before = z.string().max(106).optional().parse(data.before);
  if (data.feedback === true) return feedbackHistory(user.id, before);
  const cutoff = new Date(Date.now() - supportLifetime);
  const page = await conversationPage(
    { userId: user.id, category: "EVA_SUPPORT" },
    30,
    before,
    cutoff,
  );
  if (!page) throw new StudyMessage("Please refresh this conversation.");
  return { ...page, cutoff: cutoff.toISOString() };
}
