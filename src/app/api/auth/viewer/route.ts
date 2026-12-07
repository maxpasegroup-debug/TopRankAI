import { apiOk, getRequestId, handleApiError } from "@/server/api/responses";
import { getCurrentUser } from "@/server/auth/session";

/** Minimal, uncached identity for public navigation, including expired sessions. */
export async function GET(request: Request) {
  const requestId = getRequestId(request);
  try {
    const user = await getCurrentUser(true);
    const viewer = user
      ? { role: user.role, requiresLegalConsent: Boolean(user.requiresLegalConsent) }
      : null;
    return apiOk({ viewer }, requestId, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const response = handleApiError(error, requestId);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }
}
