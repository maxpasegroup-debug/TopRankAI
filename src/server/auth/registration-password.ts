import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { z } from "zod";
import { readRecoveryConfig } from "./recovery";
import { openPayload, sealPayload } from "./sealed-payload";
import { sessionCookieOptions } from "./session";

export const DRAFT_PASSWORD_COOKIE = "toprank_registration";
const purpose = "TopRank registration password v1";
const credential = z.object({ id: z.uuid(), email: z.email(), expires: z.number(), hash: z.string() });

export async function rememberRegistrationPassword(email: string, hash: string) {
  const id = randomUUID();
  const expires = Date.now() + 24 * 60 * 60 * 1000;
  const value = sealPayload({ id, email, hash, expires }, purpose, readRecoveryConfig().key);
  (await cookies()).set(DRAFT_PASSWORD_COOKIE, value, sessionCookieOptions(new Date(expires)));
  return { id, email };
}

export async function registrationPassword() {
  const value = (await cookies()).get(DRAFT_PASSWORD_COOKIE)?.value;
  if (!value) return null;
  try {
    const saved = credential.parse(openPayload(value, purpose, readRecoveryConfig().key));
    return saved.expires > Date.now() ? saved : null;
  } catch { return null; }
}
