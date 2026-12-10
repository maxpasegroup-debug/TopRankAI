"use server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { requireRole } from "@/server/auth/session";
import { hashPassword } from "@/server/auth/password";
import { prisma } from "@/server/db";
import { revalidatePath } from "next/cache";

export async function saveMember(_: string, form: FormData) {
  const admin = await requireRole(["PLATFORM_ADMIN"]);
  const input = z
    .object({
      name: z.string().trim().min(2).max(100),
      email: z.email().transform((s) => s.toLowerCase()),
      id: z.string().max(150),
      status: z.enum(["ACTIVE", "SUSPENDED", "INVITED"]),
    })
    .safeParse(Object.fromEntries(form));
  if (!input.success) return "Enter a valid name, email and account status.";
  const { name, email, id, status } = input.data;
  try {
    const newHash = !id
      ? await hashPassword(randomBytes(36).toString("base64url"))
      : null;
    const message = await prisma.$transaction(async (tx) => {
      if (id) {
        const previous = await tx.user.findUnique({
          where: { id },
          select: { email: true, role: true, status: true },
        });
        if (!previous || previous.status === "DELETED")
          return "That account has been removed.";
        if (
          previous.role === "PLATFORM_ADMIN" &&
          (status !== previous.status || email !== previous.email)
        )
          return "Use the administrator’s own account recovery to manage sign-in.";
        const changedEmail = email !== previous.email;
        await tx.user.update({
          where: { id },
          data: {
            name,
            email,
            status,
            ...(changedEmail ? { emailVerifiedAt: null } : {}),
          },
        });
        if (changedEmail || status !== previous.status) {
          await tx.session.updateMany({
            where: { userId: id, revokedAt: null },
            data: { revokedAt: new Date() },
          });
          await tx.passwordReset.updateMany({
            where: { userId: id, consumedAt: null },
            data: { consumedAt: new Date(), deliveryPayload: null },
          });
        }
      } else {
        if (status !== "ACTIVE")
          return "Create the account as active so its owner can set a password.";
        const member = await tx.user.create({
          data: {
            name,
            email,
            status: "ACTIVE",
            role: "CANDIDATE",
            passwordHash: newHash!,
          },
          select: { id: true },
        });
        await tx.auditEvent.create({
          data: {
            actorId: admin.id,
            action: "ADMIN_CREATED_USER",
            entity: "User",
            entityId: member.id,
          },
        });
        return "Account created. The learner can choose Forgot your password on sign-in to set their password by email.";
      }
      await tx.auditEvent.create({
        data: {
          actorId: admin.id,
          action: "ADMIN_UPDATED_USER",
          entity: "User",
          entityId: id,
        },
      });
      return "User updated.";
    });
    revalidatePath("/admin", "layout");
    return message;
  } catch {
    return "Couldn’t save this user. Check whether the email is already in use.";
  }
}
export async function removeMember(_: string, form: FormData) {
  const admin = await requireRole(["PLATFORM_ADMIN"]),
    id = String(form.get("id") ?? ""),
    confirm = String(form.get("confirm") ?? "")
      .trim()
      .toLowerCase();
  if (id === admin.id)
    return "You can’t delete the account you are signed in with.";
  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id },
      select: { email: true, role: true, status: true },
    });
    if (!user || user.status === "DELETED" || user.email !== confirm)
      return "Enter this account’s email to confirm deletion.";
    if (user.role === "PLATFORM_ADMIN")
      return "This administrator is protected.";
    const recurring = await tx.billingCheckout.count({
      where: {
        userId: id,
        planId: { not: null },
        providerId: { not: null },
        state: {
          in: [
            "creating",
            "created",
            "active",
            "pending",
            "authenticated",
            "paused",
            "halted",
            "cancelling",
          ],
        },
      },
    });
    if (recurring)
      return "Close the recurring checkout or cancel its mandate before removing this account.";
    await tx.user.update({ where: { id }, data: { status: "DELETED" } });
    await tx.session.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.passwordReset.updateMany({
      where: { userId: id, consumedAt: null },
      data: { consumedAt: new Date(), deliveryPayload: null },
    });
    await tx.auditEvent.create({
      data: {
        actorId: admin.id,
        action: "ADMIN_REMOVED_USER",
        entity: "User",
        entityId: id,
      },
    });
    return "Account removed. Billing and audit records are retained.";
  });
  revalidatePath("/admin", "layout");
  return result;
}
export async function publishRecording(_: string, form: FormData) {
  await requireRole(["PLATFORM_ADMIN"]);
  const published = form.get("publish") === "yes";
  const r = await prisma.studioRecording.updateMany({
    where: { id: String(form.get("id")) },
    data: { published },
  });
  revalidatePath("/app/brain");
  revalidatePath("/admin/brain");
  return r.count
    ? published
      ? "Published to the student library."
      : "Recording moved to drafts."
    : "Recording unavailable.";
}
export async function addExpense(_: string, form: FormData) {
  const admin = await requireRole(["PLATFORM_ADMIN"]);
  const row = z
    .object({
      label: z.string().trim().min(2).max(140),
      amount: z.string().regex(/^\d{1,7}(?:\.\d{1,2})?$/),
      date: z.iso.date(),
      requestId: z.uuid(),
    })
    .safeParse(Object.fromEntries(form));
  if (!row.success || Number(row.data.amount) <= 0)
    return "Enter a description, a date and an amount greater than zero.";
  const r = row.data;
  await prisma.$transaction(async (tx) => {
    const saved = await tx.operatingExpense.createMany({
      data: [
        {
          id: r.requestId,
          label: r.label,
          incurredOn: new Date(r.date + "T00:00:00Z"),
          amountPaise: Math.round(Number(r.amount) * 100),
        },
      ],
      skipDuplicates: true,
    });
    if (saved.count)
      await tx.auditEvent.create({
        data: {
          actorId: admin.id,
          action: "EXPENSE_RECORDED",
          entity: "OperatingExpense",
          entityId: r.requestId,
        },
      });
  });
  revalidatePath("/admin/finance");
  revalidatePath("/admin");
  return "Expense recorded.";
}
