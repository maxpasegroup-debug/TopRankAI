import { redirect } from "next/navigation";
import { requireRole } from "@/server/auth/session";
import { candidateRoles } from "@/server/auth/roles";
import { hasPro } from "@/server/platform/pro";
import { assertStudent } from "@/server/student/service";
import { prisma } from "@/server/db";

export default async function MockLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(candidateRoles);
  assertStudent(user);
  if (!await hasPro(user.id)) redirect("/app/intro");
  const profile = await prisma.studentProfile.findUnique({
    where: { userId: user.id },
    select: { onboardingCompletedAt: true, user: { select: { onboardingCompletedAt: true } } },
  });
  if (!profile?.onboardingCompletedAt && !profile?.user.onboardingCompletedAt) redirect("/app/dream-book");
  return children;
}
