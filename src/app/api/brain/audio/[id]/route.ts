import { getCurrentUser } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { getEnv } from "@/server/env";
import { hasPro } from "@/server/platform/pro";
import { getAudioPass } from "@/server/platform/audio-pass";

export const dynamic = "force-dynamic";
const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
function fail(status: number) {
  return new Response(null, { status, headers: privateHeaders });
}
function trustedRecording(url: URL) {
  const env = getEnv();
  if (url.protocol !== "https:" || url.username || url.password) return false;
  if (env.CLOUDINARY_CLOUD_NAME && url.origin === "https://res.cloudinary.com" &&
    url.pathname.startsWith("/" + env.CLOUDINARY_CLOUD_NAME + "/video/")) return true;
  if (!env.R2_PUBLIC_BASE_URL) return false;
  const base = new URL(env.R2_PUBLIC_BASE_URL);
  return url.origin === base.origin && url.pathname.startsWith(base.pathname.replace(/\/$/, "") + "/brain-audio/");
}
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return fail(401);
  if (!["STUDENT", "CANDIDATE"].includes(user.role) || !await hasPro(user.id) || !await getAudioPass(user.id)) return fail(403);
  const { id } = await params;
  const track = await prisma.studioRecording.findFirst({ where: { id, published: true }, select: { url: true } });
  if (!track) return fail(404);
  try {
    const url = new URL(track.url);
    if (!trustedRecording(url)) return fail(502);
    const headers = new Headers();
    const range = request.headers.get("range");
    if (range) headers.set("Range", range);
    const upstream = await fetch(url, { headers, redirect: "error", cache: "no-store", signal: request.signal });
    if (!upstream.ok && upstream.status !== 416) return fail(502);
    const responseHeaders = new Headers(privateHeaders);
    for (const header of ["content-type", "content-length", "content-range", "accept-ranges"]) {
      const value = upstream.headers.get(header);
      if (value) responseHeaders.set(header, value);
    }
    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
  } catch {
    return fail(502);
  }
}
