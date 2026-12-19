"use server";
import { cookies } from "next/headers";

import { prisma } from "@/server/db";
import {
  requireAuth,
  SESSION_COOKIE,
  studentToken,
  hashSessionToken,
} from "@/server/auth/session";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { newPasswordSchema } from "@/server/auth/validation";
import { limitAccountEmail } from "@/server/auth/email-limits";
import { readRecoveryConfig } from "@/server/auth/recovery";
import { deliverPasswordNotices } from "@/server/auth/password-notices";
export async function changeOwnPassword(_: string, form: FormData) {
  const user = await requireAuth();
  const token = studentToken.getStore() ?? (await cookies()).get(SESSION_COOKIE)?.value;
  const parsed = newPasswordSchema.safeParse(form.get("password"));
  if (!parsed.success || parsed.data !== form.get("confirm"))
    return "Enter matching passwords between 8 and 72 characters.";
  if (!token) return "Sign in again to change your password.";
  try {
    await limitAccountEmail("reset", "session:" + user.id);
  } catch {
    return "Please try again in a few minutes.";
  }
  const row = await prisma.user.findUnique({
    where: { id: user.id, status: "ACTIVE" },
    select: { passwordHash: true, email: true, pinHash: true },
  });
  if (!row || row.pinHash)
    return "Password change is unavailable for this sign-in.";
  if (await verifyPassword(parsed.data, row.passwordHash))
    return "Choose a different password from the one you use now.";
  let config;
  try {
    config = readRecoveryConfig();
  } catch {
    return "Security email is temporarily unavailable. Please try again shortly.";
  }
  const hash = await hashPassword(parsed.data);
  const saved = await prisma.$transaction(async (tx) => {
    const active = await tx.session.findFirst({
      where: {
        userId: user.id,
        tokenHash: hashSessionToken(token),
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: { id: true },
    });
    if (!active) return false;
    const result = await tx.user.updateMany({
      where: { id: user.id, status: "ACTIVE", passwordHash: row.passwordHash },
      data: { passwordHash: hash },
    });
    if (!result.count) return false;
    await tx.session.updateMany({
      where: { userId: user.id, id: { not: active.id }, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.passwordReset.updateMany({
      where: { userId: user.id, consumedAt: null },
      data: { consumedAt: new Date(), deliveryPayload: null },
    });
    await tx.auditEvent.create({
      data: {
        actorId: user.id,
        entity: "User",
        entityId: user.id,
        action: "PASSWORD_CHANGED",
      },
    });
    return tx.passwordChangeNotice.create({
      data: { email: row.email },
      select: { id: true },
    });
  });
  if (!saved) return "Your session changed. Sign in again and retry.";
  const sent = await deliverPasswordNotices(config, saved.id).catch(() => 0);
  return sent
    ? "Password changed. We sent a security notice to your email."
    : "Password changed. Your security email is queued for delivery.";
}
