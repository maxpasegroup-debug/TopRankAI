import { redirect } from "next/navigation";
import { requireRole } from "@/server/auth/session";
import { candidateRoles } from "@/server/auth/roles";
import { hasPro } from "@/server/platform/pro";

export default async function StudyLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(candidateRoles);
  if (!await hasPro(user.id)) redirect("/app/intro");
  return children;
}
