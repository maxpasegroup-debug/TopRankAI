import { createHash } from "node:crypto";
import type { AuthRateLimiter } from "./rate-limit";
import { normalizeAccount } from "./rate-limit-identity";

// PostgreSQL serializes increments on the unique window ID across app replicas.
// One service-wide budget bounds attempts spread across many account names.
export const postgresAuthLimiter: AuthRateLimiter = {
  async check() {
    const { prisma } = await import("@/server/db");
    const [result] = await prisma.$queryRaw<{ ready: boolean }[]>`
      SELECT has_table_privilege(current_user, '"PinAttemptWindow"', 'INSERT')
         AND has_table_privilege(current_user, '"PinAttemptWindow"', 'UPDATE')
         AND has_table_privilege(current_user, '"PinAttemptWindow"', 'SELECT') AS ready
    `;
    return result?.ready === true;
  },
  async consume(action, identity) {
    const { prisma } = await import("@/server/db");
    const account =
      identity &&
      createHash("sha256")
        .update(normalizeAccount(identity.account))
        .digest("hex");
    const id = "auth:" + action + ":" + (account ?? "global");
    const window = account ? 900 : 60;
    const maximum = account ? 10 : 180;
    const rows = await prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO "PinAttemptWindow" ("id", "count", "endsAt")
      VALUES (${id}, 1, NOW() + ${window} * INTERVAL '1 second')
      ON CONFLICT ("id") DO UPDATE SET
        "count" = CASE WHEN "PinAttemptWindow"."endsAt" <= NOW() THEN 1 ELSE "PinAttemptWindow"."count" + 1 END,
        "endsAt" = CASE WHEN "PinAttemptWindow"."endsAt" <= NOW() THEN EXCLUDED."endsAt" ELSE "PinAttemptWindow"."endsAt" END
      WHERE "PinAttemptWindow"."endsAt" <= NOW() OR "PinAttemptWindow"."count" < ${maximum}
      RETURNING "count"
    `;
    if (!account && rows[0]?.count === 1) {
      await prisma.pinAttemptWindow.deleteMany({
        where: { id: { startsWith: "auth:" }, endsAt: { lt: new Date() } },
      });
    }
    return rows.length
      ? { allowed: true }
      : { allowed: false, retryAfterSeconds: window };
  },
};
