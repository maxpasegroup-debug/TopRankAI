import { z } from "zod";
import { getCurrentUser } from "@/server/auth/session";
import { candidateRoles, canAccessRole } from "@/server/auth/roles";
import { requireAuthOrigin } from "@/server/auth/request-security";
import { feedbackHistory } from "@/server/platform/feedback-history";
import { submitFeedback } from "@/server/platform/submit-feedback";
const fail = (message: string, status: number) => Response.json({ message }, { status });
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || !canAccessRole(user.role, candidateRoles)) return fail("Sign in with a student account.", user ? 403 : 401);
  const before = new URL(request.url).searchParams.get("before") ?? undefined;
  if (before !== undefined && (!before.length || before.length > 128)) return fail("Invalid message.", 400);
  return Response.json(await feedbackHistory(user.id, before), { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) { return submitFeedback(request); }
