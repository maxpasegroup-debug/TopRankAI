import { prisma } from "@/server/db";
import { company } from "@/shared/company";
import { passwordChangedEmail } from "./account-email";
export async function deliverPasswordNotices(
  config: { from: string; apiKey: string },
  id?: string,
) {
  const now = new Date(),
    notices = await prisma.passwordChangeNotice.findMany({
      where: { id, retryAt: { lte: now } },
      orderBy: { retryAt: "asc" },
      take: id ? 1 : 5,
    });
  let sent = 0;
  for (const notice of notices) {
    const claimed = await prisma.passwordChangeNotice.updateMany({
      where: { id: notice.id, retryAt: { lte: now } },
      data: { retryAt: new Date(now.getTime() + 60_000) },
    });
    if (!claimed.count) continue;
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(5000),
        headers: {
          Authorization: "Bearer " + config.apiKey,
          "Content-Type": "application/json",
          "Idempotency-Key": "password-change-" + notice.id,
        },
        body: JSON.stringify({
          from: "TopRank AI <" + config.from + ">",
          to: [notice.email],
          reply_to: company.email,
          ...passwordChangedEmail(),
        }),
      });
      await res.body?.cancel();
      if (res.ok) {
        await prisma.passwordChangeNotice.deleteMany({
          where: { id: notice.id },
        });
        sent++;
      }
    } catch {
      /* The stored notice becomes eligible for another delivery attempt. */
    }
  }
  return sent;
}
