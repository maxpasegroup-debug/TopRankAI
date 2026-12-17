import { getCurrentUser } from "@/server/auth/session";
import { candidateRoles, canAccessRole } from "@/server/auth/roles";
import { prisma } from "@/server/db";
import { supportLifetime } from "@/shared/learner-feedback";
import { serveMedia } from "@/server/storage/r2";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  if (!user || !canAccessRole(user.role, candidateRoles)) return new Response(null, { status: user ? 403 : 401, headers });
  const { id } = await params;
  const image = await prisma.feedbackImage.findFirst({
    where: { id, request: { userId: user.id, category: { not: null },
      OR: [{ category: { not: "EVA_SUPPORT" } }, { createdAt: { gte: new Date(Date.now() - supportLifetime) } }] } }, select: { objectKey: true },
  });
  if (!image) return new Response(null, { status: 404, headers });
  return serveMedia(image.objectKey, "feedback", request);
}
