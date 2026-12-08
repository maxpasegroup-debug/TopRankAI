import { createHash } from "node:crypto";
import { prisma } from "@/server/db";
import { AuthThrottleError } from "./request-security";

// Shared limits work across Railway replicas without trusting client-supplied IP headers.
export async function limitAccountEmail(
  action: "signup" | "recovery" | "reset" | "draft-password",
  identity: string,
) {
  const scope = "mail:" + action + ":";
  const hash = createHash("sha256").update(identity).digest("hex");
  const limits: [string, number, number][] = [
    [scope + "global", 160, 60],
    [scope + hash + ":day", action === "reset" ? 20 : 10, 86400],
    [scope + hash + ":minute", action === "reset" || action === "draft-password" ? 5 : 1, 60],
  ];
  await prisma.$transaction(async (tx) => {
    for (const [key, maximum, seconds] of limits) {
      const updated = await tx.$executeRaw`
        INSERT INTO "PinAttemptWindow" ("id", "count", "endsAt")
        VALUES (${key}, 1, NOW() + ${seconds} * INTERVAL '1 second')
        ON CONFLICT ("id") DO UPDATE SET
          "count" = CASE WHEN "PinAttemptWindow"."endsAt" <= NOW() THEN 1 ELSE "PinAttemptWindow"."count" + 1 END,
          "endsAt" = CASE WHEN "PinAttemptWindow"."endsAt" <= NOW() THEN EXCLUDED."endsAt" ELSE "PinAttemptWindow"."endsAt" END
        WHERE "PinAttemptWindow"."endsAt" <= NOW() OR "PinAttemptWindow"."count" < ${maximum}
      `;
      if (!updated) throw new AuthThrottleError(seconds);
    }
    if (Math.random() < 0.02) {
      await tx.pinAttemptWindow.deleteMany({
        where: { id: { startsWith: "mail:" }, endsAt: { lt: new Date() } },
      });
    }
  });
}
