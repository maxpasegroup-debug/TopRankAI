import { prisma } from "@/server/db";
import { liveCheckoutEnabled } from "./razorpay";
import { hasPublishedBrainAudio } from "./audio-pass";
import { planLabel } from "@/shared/subscriptions";

const date = (value: Date) =>
  value.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

export async function checkoutOptions(userId: string) {
  const [mandates, audioPublished] = await Promise.all([
    prisma.billingCheckout.findMany({
      where: {
        userId,
        planId: { not: null },
        providerId: { not: null },
        OR: [
          {
            state: {
              in: [
                "active",
                "pending",
                "halted",
                "paused",
                "authenticated",
                "cancelling",
              ],
            },
          },
          { state: "created", expiresAt: { gt: new Date() } },
        ],
      },
      orderBy: { createdAt: "desc" },
    }),
    hasPublishedBrainAudio(),
  ]);
  const mode: "live" | "demo" | "closed" = liveCheckoutEnabled()
    ? "live"
    : process.env.NODE_ENV === "production"
      ? "closed"
      : "demo";
  const subscriptions = mandates.map((item) => ({
    id: item.id,
    label: planLabel(item.product),
    switchDate: item.switchAt && item.switchAt > new Date() ? date(item.switchAt) : undefined,
    plan: item.product,
    state: item.state,
    credits: item.credits,
    months: item.billingMonths === 12 ? 12 as const : 1 as const,
  }));
  return { mode, audioPublished, subscriptions };
}
