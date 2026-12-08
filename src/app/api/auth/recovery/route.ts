import { after } from "next/server";
import { limitAccountEmail } from "@/server/auth/email-limits";
import { apiOk, getRequestId, handleApiError } from "@/server/api/responses";
import { recoverySchema } from "@/server/auth/validation";
import { queuePasswordRecovery, deliverPasswordRecoveries } from "@/server/auth/recovery";
import { AuthThrottleError, enforceAuthIdentityRateLimit, enforceAuthRateLimit, readAuthJson, requireAuthOrigin } from "@/server/auth/request-security";

export async function POST(request: Request) {
  const id = getRequestId(request);
  try {
    requireAuthOrigin(request);
    const postgresLimits = process.env.AUTH_EMAIL_RATE_LIMIT_STORE === "postgres";
    if (!postgresLimits) await enforceAuthRateLimit("login");
    const body = recoverySchema.parse(await readAuthJson(request));
    if (postgresLimits) await limitAccountEmail("recovery", body.email);
    else await enforceAuthIdentityRateLimit("login", request, "recovery:" + body.email);
    const queued = await queuePasswordRecovery(body.email);
    after(async () => { await deliverPasswordRecoveries(); });
    return apiOk(queued, id, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { const response = handleApiError(error, id); if (error instanceof AuthThrottleError) response.headers.set("Retry-After", String(error.retryAfterSeconds)); return response; }
}
