import { signedInDestination } from "@/components/platform/session-navigation";
import { redirect } from "next/navigation";
import { requireAuth } from "@/server/auth/session";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requireAuth();
  redirect(signedInDestination(user));
}
