import { createHmac, randomInt, randomUUID } from "node:crypto";
import { z } from "zod";
import { company } from "@/shared/company";
import { gmailCorrection, gmailTypoMessage } from "@/shared/verification-email";
import { prisma } from "@/server/db";
import type { Tx } from "@/server/db/transaction";
import { ValidationApiError } from "@/server/api/errors";
import { createSessionToken, hashSessionToken } from "./session";
import { readRecoveryConfig } from "./recovery";
import { limitAccountEmail } from "./email-limits";
import { verificationEmail } from "./account-email";

const purpose = "PASSWORD_SIGNUP";
const invalid = () =>
  new ValidationApiError(
    "That code is incorrect or has expired. Check the newest email or request another code.",
  );
const proofSchema = z.object({
  challenge: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  code: z.string().regex(/^\d{6}$/),
});
function codeHash(key: Buffer, id: string, code: string) {
  return createHmac("sha256", key)
    .update(purpose + ":" + id + ":" + code)
    .digest("hex");
}

export async function sendRegistrationCode(
  email: string,
  transport: typeof fetch = fetch,
) {
  if (gmailCorrection(email)) throw new ValidationApiError(gmailTypoMessage);
  const config = readRecoveryConfig();
  await limitAccountEmail("signup", email);
  const challenge = createSessionToken();
  const id = randomUUID();
  const code = randomInt(1_000_000).toString().padStart(6, "0");
  await prisma.emailOtpChallenge.create({
    data: {
      id,
      email,
      purpose,
      tokenHash: hashSessionToken(challenge),
      codeHash: codeHash(config.key, id, code),
      expiresAt: new Date(Date.now() + 600_000),
    },
  });
  try {
    const response = await transport("https://api.resend.com/emails", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(7000),
      headers: {
        authorization: "Bearer " + config.apiKey,
        "content-type": "application/json",
        "Idempotency-Key": "signup/" + id,
      },
      body: JSON.stringify({
        from: `TopRank AI <${config.from}>`,
        to: [email],
        reply_to: company.email,
        subject: "Verify your email for TopRank AI",
        ...verificationEmail(code, "registration"),
      }),
    });
    if (
      !response.ok ||
      !z.object({ id: z.string().min(1) }).safeParse(await response.json())
        .success
    )
      throw new Error();
    await prisma.emailOtpChallenge.update({
      where: { id },
      data: { deliveryState: "SENT" },
    });
    return challenge;
  } catch {
    await prisma.emailOtpChallenge.update({
      where: { id },
      data: { deliveryState: "FAILED", consumedAt: new Date() },
    });
    throw new Error("Email delivery unavailable");
  }
}

export async function checkRegistrationCode(email: string, input: unknown) {
  const parsed = proofSchema.safeParse(input);
  if (!parsed.success) throw invalid();
  const config = readRecoveryConfig();
  const where = {
    email,
    purpose,
    tokenHash: hashSessionToken(parsed.data.challenge),
    consumedAt: null,
    deliveryState: "SENT",
    expiresAt: { gt: new Date() },
    attempts: { lt: 5 },
  };
  const row = await prisma.emailOtpChallenge.findFirst({
    where,
    select: { id: true },
  });
  if (!row) throw invalid();
  // Commit a guess before comparing. Failed attempts also count, including concurrent guesses.
  const attempt = await prisma.emailOtpChallenge.updateMany({
    where: { ...where, id: row.id },
    data: { attempts: { increment: 1 } },
  });
  if (!attempt.count) throw invalid();
  const match = await prisma.emailOtpChallenge.findFirst({
    where: {
      id: row.id,
      codeHash: codeHash(config.key, row.id, parsed.data.code),
    },
    select: { id: true },
  });
  if (!match) throw invalid();
  return row.id;
}

export async function consumeRegistrationCode(
  tx: Tx,
  id: string,
  email: string,
) {
  const now = new Date();
  const claimed = await tx.emailOtpChallenge.updateMany({
    where: {
      id,
      email,
      purpose,
      deliveryState: "SENT",
      consumedAt: null,
      expiresAt: { gt: now },
    },
    data: { verifiedAt: now, consumedAt: now },
  });
  if (claimed.count !== 1) throw invalid();
}
