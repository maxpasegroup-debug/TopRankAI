import { getCurrentUser } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { serveMedia } from "@/server/storage/r2";
import { hasBrainPro } from "@/server/platform/pro";
import { getAudioPass } from "@/server/platform/audio-pass";

export const dynamic = "force-dynamic";
const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
function fail(status: number) {
  return new Response(null, { status, headers: privateHeaders });
}
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return fail(401);
  const admin = user.role === "PLATFORM_ADMIN";
  if (!admin && (!["STUDENT", "CANDIDATE"].includes(user.role) || !await hasBrainPro(user.id) || !await getAudioPass(user.id))) return fail(403);
  const { id } = await params;
  const track = await prisma.studioRecording.findFirst({ where: { id, ...(admin ? {} : { published: true }) }, select: { url: true } });
  if (!track) return fail(404);
  if (!track.url.startsWith("r2:")) return fail(404);
  return serveMedia(track.url.slice(3),"brain-audio",request);
}
