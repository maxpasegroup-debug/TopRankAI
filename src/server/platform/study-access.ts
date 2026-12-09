import { redirect } from "next/navigation";
import { requireAuth } from "@/server/auth/session";
import { ApiError } from "@/server/api/errors";
import { hasPro } from "./pro";

export class SubscriptionRequired extends ApiError {
  constructor() {
    super(402, "SUBSCRIPTION_REQUIRED", "Choose Standard or Pro to continue your preparation.");
  }
}

export async function requireStudyAccess(userId: string) {
  if (!await hasPro(userId)) throw new SubscriptionRequired();
}

export async function requireStudyUser() {
  const user = await requireAuth();
  if (user.role !== "CANDIDATE" && user.role !== "STUDENT") redirect("/app");
  if (!await hasPro(user.id)) redirect("/app?plans=required");
  return user;
}
