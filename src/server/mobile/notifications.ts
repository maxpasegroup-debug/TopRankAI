import { z } from "zod";
import { prisma } from "../db";
import { hashSessionToken, studentToken } from "../auth/session";
import { PREPARATION_MS } from "@/shared/daily-workload";
import { getPaperSchedule } from "../platform/paper-schedule";
import { partForSlot } from "../platform/candidate";
import { sittingKey } from "../platform/scheduled-sitting";
import { supportsFullPaper } from "../platform/patterns";
import { addDays, todayDate } from "../platform/utils";
import type { Book, Data } from "./student";

const expoToken = z.string().regex(/^(?:Exponent|Expo)PushToken\[[a-zA-Z0-9_-]{12,200}\]$/);
export async function pushRegistration(userId: string, data: Data) {
  const token = studentToken.getStore();
  if (!token) throw new Error("Missing student session");
  const session = await prisma.session.findFirstOrThrow({
    where: {
      userId,
      tokenHash: hashSessionToken(token),
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    select: { id: true },
  });
  const endpoint = data.token === null ? null : "expo:" + expoToken.parse(data.token);
  await prisma.$transaction(async (tx) => {
    // Use the existing session-scoped delivery queue. Removing the old device
    // also clears pending messages from a previous owner of this phone.
    await tx.pushDevice.deleteMany({
      where: {
        sessionId: session.id,
        endpoint: { startsWith: "expo:", ...(endpoint ? { not: endpoint } : {}) },
      },
    });
    if (!endpoint) return;
    const previous = await tx.pushDevice.findUnique({
      where: { endpoint },
      select: { sessionId: true },
    });
    if (previous?.sessionId === session.id) return;
    if (previous) await tx.pushDevice.delete({ where: { endpoint } });
    await tx.pushDevice.create({ data: { sessionId: session.id, endpoint, auth: "", p256dh: "" } });
  });
  return { ok: true };
}

export async function sendNativeAlert(endpoint: string, id: string, ttl: number) {
  const token = expoToken.parse(endpoint.slice(5));
  const training = id.startsWith("paper-reminder-") || id.startsWith("paper-ready-");
  // No exam names, private messages or account details in third-party push payloads.
  const res = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      ...(process.env.EXPO_PUSH_ACCESS_TOKEN
        ? { Authorization: "Bearer " + process.env.EXPO_PUSH_ACCESS_TOKEN }
        : {}),
    },
    body: JSON.stringify({
      to: token,
      title: "TopRank AI",
      sound: "default",
      priority: "high",
      channelId: "toprank-updates",
      ttl,
      body: training
        ? id.startsWith("paper-ready-")
          ? "Your practice paper is ready."
          : "Your practice session starts soon. Open Training Arena."
        : "You have a new notification.",
      data: { screen: training ? "training" : "notifications", source: "toprank" },
    }),
  });
  if (!res.ok) throw new Error("Push request failed");
  const reply = await res.json();
  const ticket = Array.isArray(reply.data) ? reply.data[0] : reply.data;
  if (ticket?.status === "ok") return;
  if (ticket?.details?.error === "DeviceNotRegistered")
    throw Object.assign(new Error("Device unavailable"), { statusCode: 410 });
  throw new Error("Push request rejected");
}

export async function inbox(userId: string) {
  const where = { userId, dismissedAt: null };
  const [alerts, unread] = await Promise.all([
    prisma.notification.findMany({
      where,
      select: { id: true, title: true, body: true, createdAt: true, readAt: true },
      take: 40,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    }),
    prisma.notification.count({ where: { ...where, readAt: null } }),
  ]);
  return { alerts, unread };
}

// Local fallback for Expo Go or a build without push credentials. Only the
// first paper is predictable on future days. Later papers depend on submission.
export async function reminders(userId: string, book: Book) {
  const today = todayDate(),
    now = Date.now();
  const reminders: { at: number; id: string; name: string }[] = [];
  for (const dream of book.dreams) {
    const exam = dream.target;
    if (!exam || exam.waitingForResult || dream.waitingForResult) continue;
    const slots = await getPaperSchedule(userId, exam, today);
    for (let offset = 0; offset < 7; offset++) {
      const date = addDays(today, offset),
        day = date.toISOString().slice(0, 10);
      if (dream.date && day > dream.date) break;
      const slot =
        offset === 0
          ? slots.find((s) => s.status !== "SUBMITTED")
          : {
              startsAt: new Date(+date + (exam.dailyStartMinutes - 330) * 60000),
              slot: 0,
              hasPaper: false,
              status: "SCHEDULED",
            };
      if (
        !slot ||
        slot.hasPaper ||
        slot.status !== "SCHEDULED" ||
        +slot.startsAt - PREPARATION_MS <= now
      )
        continue;
      const part = partForSlot(exam, date, slot.slot);
      if (!supportsFullPaper(part, exam.code)) continue;
      reminders.push({
        name: exam.shortName || exam.name,
        at: +slot.startsAt - PREPARATION_MS,
        id:
          "paper-reminder-" + sittingKey(exam.targetId, day, slot.slot, slot.startsAt, exam.level, part),
      });
    }
  }
  return { reminders: reminders.sort((a, b) => a.at - b.at).slice(0, 48) };
}
