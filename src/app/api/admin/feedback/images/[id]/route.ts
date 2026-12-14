import { getCurrentUser } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { serveMedia } from "@/server/storage/r2";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  if (user?.role !== "PLATFORM_ADMIN") return new Response(null, { status: user ? 403 : 401, headers });
  const { id } = await params;
  const image = await prisma.feedbackImage.findUnique({ where: { id }, select: { objectKey: true } });
  if (!image) return new Response(null, { status: 404, headers });
  return serveMedia(image.objectKey,"feedback",request);
}
