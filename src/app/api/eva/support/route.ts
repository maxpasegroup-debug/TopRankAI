import { cookies } from "next/headers";
import { randomBytes, createHash } from "node:crypto";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth/session";
import { canAccessRole, candidateRoles } from "@/server/auth/roles";
import { requireAuthOrigin } from "@/server/auth/request-security";
import { prisma } from "@/server/db";
import { readForm } from "@/server/api/bounded-form";
import { hasPro } from "@/server/platform/pro";
import { submitFeedback } from "@/server/platform/submit-feedback";
import {
  conversationPage,
  feedbackMessage,
  feedbackMessageSelect,
} from "@/server/platform/feedback-history";
import { supportLifetime } from "@/shared/learner-feedback";
import { supportAnswer } from "@/shared/eva-support";
import { includedChat } from "@/server/ai/eva-policy";
import { supportOperation, includedFacts } from "@/server/platform/eva-support";

const cookieName = "toprank_eva_guest";
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });
async function guest(create: boolean) {
  const jar = await cookies();
  let token = jar.get(cookieName)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    if (!create) return null;
    token = randomBytes(32).toString("hex");
    jar.set(cookieName, token, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/api/eva/support",
      maxAge: 90 * 86400,
    });
  }
  return createHash("sha256").update(token).digest("hex");
}
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (user && !canAccessRole(user.role, candidateRoles))
    return json({ message: "Open your student workspace." }, 403);
  const owner = user
    ? { userId: user.id }
    : { guestHash: (await guest(true))! };
  const where = { ...owner, category: "EVA_SUPPORT" as const };
  const cursor = new URL(request.url).searchParams.get("before");
  const cutoff = new Date(Date.now() - supportLifetime);
  if (cursor && cursor.length > 106) return json({ message: "Conversation unavailable." }, 404);
  const page = await conversationPage(where, 30, cursor || undefined, cutoff);
  if (!page) return json({ message: "Conversation unavailable." }, 404);
  const { messages } = page;
  const questions = messages.filter(row => !row.replyAt);
  if (user && questions.length) {
    const charges = await prisma.activityCharge.findMany({
      where: { userId: user.id, operation: { in: questions.map(row => supportOperation(row.id)) } },
      select: { operation: true, cost: true },
    });
    const receipts = new Map(charges.map(entry => [entry.operation, entry.cost]));
    for (const row of questions) row.creditsSpent = receipts.get(supportOperation(row.id));
  }
  return json({
    messages,
    hasOlder: page.hasOlder,
    cutoff: cutoff.toISOString(),
    included:includedChat(),
    paid: user ? await hasPro(user.id) : false,
    signedIn: !!user,
  });
}
export async function POST(request: Request) {
  try {
    requireAuthOrigin(request);
  } catch {
    return json({ message: "Reopen the conversation and try again." }, 403);
  }
  const user = await getCurrentUser();
  if (user) return submitFeedback(request, true);
  const guestHash = await guest(false);
  if (!guestHash)
    return json({ message: "Open EVA Support again to reconnect." }, 409);
  const form = await readForm(request, 12000).catch(() => null);
  if (!form || form.has("images"))
    return json({ message: "Guests can send text messages." }, 400);
  const parsed = z
    .object({
      message: z.string().trim().min(1).max(2000),
      requestKey: z.uuid(),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return json({ message: "Enter a message of up to 2,000 characters." }, 400);
  const { message, requestKey } = parsed.data;
  // A shared guest budget bounds anonymous writes even when cookies are cleared.
  const entry = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('eva-guest-support'))`;
    const existing = await tx.helpRequest.findUnique({
      where: { guestHash_requestKey: { guestHash, requestKey } },
      select: feedbackMessageSelect,
    });
    if (existing && existing.createdAt.getTime() < Date.now() - supportLifetime)
      return json({ message: "This message expired. Please start a new one." }, 409);
    if (existing)
      return existing.message === message
        ? json({ entry: feedbackMessage(existing) })
        : json({ message: "Please send your edited message again." }, 409);
    const since = new Date(Date.now() - 3600000);
    const recent = {
      category: "EVA_SUPPORT" as const,
      createdAt: { gte: since },
    };
    if (
      (await tx.helpRequest.count({ where: { ...recent, guestHash } })) >= 30 ||
      (await tx.helpRequest.count({ where: { ...recent, userId: null } })) >=
        1000
    )
      return json(
        { message: "Please try again later. The support inbox is busy." },
        429,
      );
    const row = await tx.helpRequest.create({
      data: {
        guestHash,
        requestKey,
        message,
        category: "EVA_SUPPORT",
        subject: "Asked through EVA Support",
          autoReply: includedFacts(supportAnswer(message)),
      },
      select: feedbackMessageSelect,
    });
    return json({ entry: feedbackMessage(row) }, 201);
  });
  return entry;
}
