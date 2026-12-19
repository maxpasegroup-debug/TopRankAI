import { readForm } from "@/server/api/bounded-form";
import { getProSubscription } from "./pro";
import { paidSupportAnswer, saveSupportReply, includedFacts } from "./eva-support";
import { supportAnswer, supportHandoff } from "@/shared/eva-support";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth/session";
import { candidateRoles, canAccessRole } from "@/server/auth/roles";
import { requireAuthOrigin } from "@/server/auth/request-security";
import { prisma } from "@/server/db";
import { logger } from "@/server/logger";
import { supportLifetime, inboxCategories, feedbackCopy, maxFeedbackImages, maxFeedbackImageBytes } from "@/shared/learner-feedback";
import { normaliseFeedbackImage } from "@/server/storage/feedback-images";
import { feedbackMessage, feedbackMessageSelect } from "@/server/platform/feedback-history";

import { randomUUID } from "node:crypto";
import { removeMedia, writeMedia } from "@/server/storage/r2";

const fields = z.object({ category: z.enum(inboxCategories), requestKey: z.uuid(), message: z.string().trim().max(2000) });
const bodyLimit = maxFeedbackImages * maxFeedbackImageBytes + 32_768;
const fail = (message: string, status: number) => Response.json({ message }, { status });

export async function submitFeedback(request: Request, support = false) {
  const user = await getCurrentUser();
  if (!user || !canAccessRole(user.role, candidateRoles)) return fail("Sign in with a student account.", user ? 403 : 401);
  try { requireAuthOrigin(request); } catch { return fail("Reopen Settings and try again.", 403); }
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data")) return fail("Use the feedback form to send a message.", 415);
  const form = await readForm(request, bodyLimit).catch(() => null);
  if (!form) return fail("The upload could not be read. Choose up to three images of 5 MB each.", 413);
  return submitStudentFeedback(user, form, support);
}

// Call only after website origin/session checks or mobile bearer authentication.
export async function submitStudentFeedback(user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>, form: FormData, support: boolean) {
  if (!canAccessRole(user.role, candidateRoles)) return fail("Sign in with a student account.", 403);
  const input = fields.safeParse(Object.fromEntries(["category", "requestKey", "message"].map(key => [key, form.get(key)])));
  const files = form.getAll("images");
  if (!input.success || files.length > maxFeedbackImages || files.some(file => !(file instanceof File)) ||
      (!input.data.message && !files.length)) return fail("Choose a category and add a message or up to three images.", 400);
  if ((input.data.category === "EVA_SUPPORT") !== support) return fail("Choose a valid category.", 400);
  const membership = support ? await getProSubscription(user.id) : null;
  if (support && files.length && !membership) return fail("Attachments require Standard or Pro.", 403);
  const images: Awaited<ReturnType<typeof normaliseFeedbackImage>>[] = [];
  try {
    for (const file of files) images.push(await normaliseFeedbackImage(file as File));
  } catch { return fail("Choose a readable JPG, PNG or WebP image up to 5 MB.", 400); }
  const { category, message, requestKey } = input.data;
  const uploadedKeys: string[] = [];
  try {
    const outcome = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
      const previous = await tx.helpRequest.findUnique({ where: { userId_requestKey: { userId: user.id, requestKey } },
        select: { ...feedbackMessageSelect, images: { orderBy: { position: "asc" }, select: { id: true, digest: true } } } });
      if (previous) {
        if ((support && previous.createdAt.getTime() < Date.now() - supportLifetime) || previous.category !== category || previous.message !== message || previous.images.length !== images.length ||
            previous.images.some((image, i) => image.digest !== images[i].digest)) return { status: 409 as const };
        return { status: 200 as const, entry: feedbackMessage(previous) };
      }
      const recent = await tx.helpRequest.count({ where: { userId: user.id, category: { not: null }, createdAt: { gt: new Date(Date.now() - 3_600_000) } } });
      if (recent >= 20) return { status: 429 as const };
      const attachments = [];
      for (const [position, image] of images.entries()) {
        const objectKey = "feedback/" + randomUUID().replace(/-/g, "") + ".webp";
        uploadedKeys.push(objectKey);
        await writeMedia(objectKey, image.bytes, "image/webp");
        attachments.push({ objectKey, digest: image.digest, position });
      }
      const saved = await tx.helpRequest.create({ data: { userId: user.id, requestKey, category, subject: feedbackCopy[category].label,
        message, autoReply: support && !membership ? includedFacts(supportAnswer(message)) : null, images: { create: attachments } }, select: feedbackMessageSelect });
      return { status: 201 as const, entry: feedbackMessage(saved) };
    }, { timeout: 70_000 });
    if (outcome.status === 409) return fail("This submission has already been used for another message.", 409);
    if (outcome.status === 429) return fail("You’ve sent several messages recently. Please try again in an hour.", 429);
    if (membership && outcome.status === 201) {
      // Save the inbox entry first. Never hold a transaction open while EVA writes.
      const { id, createdAt } = outcome.entry;
      const answer = await paidSupportAnswer({
        userId: user.id, requestId: id, plan: membership.plan, message,
        createdAt: new Date(createdAt), attached: images.length > 0,
      }).catch(() => {
        logger.warn("EVA Support could not generate a reply");
        return { reply: supportHandoff, cost: 0 };
      });
      outcome.entry = await saveSupportReply(user.id, id, answer);
    }
    return Response.json({ received: true, entry: outcome.entry }, { status: outcome.status, headers: { "Cache-Control": "private, no-store" } });
  } catch {
    // A connection can drop after commit. Only clean up objects confirmed to have no database reference.
    await Promise.allSettled(uploadedKeys.map(async key => {
      if (!await prisma.feedbackImage.findFirst({where: {objectKey:key}, select:{id:true}})) await removeMedia(key);
    }));
    logger.warn("Learner feedback could not be confirmed");
    return fail("Your submission couldn’t be confirmed. Please try again.", 503);
  }
}
