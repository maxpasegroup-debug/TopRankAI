import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getCurrentUser } from "@/server/auth/session";
import { hasBrainPro } from "@/server/platform/pro";
import { inGameBundle } from "@/shared/skill-catalogue";

export async function GET(request: Request, { params }: { params: Promise<{ asset: string }> }) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  const fail = (status: number) => new Response(null, { status, headers });
  const { asset } = await params;
  const file = /^([a-z]+)\.(mp4|webp)$/.exec(asset);
  if (!file || !inGameBundle(file[1])) return fail(404);
  const user = await getCurrentUser();
  if (!user) return fail(401);
  if (!await hasBrainPro(user.id)) return fail(403);

  const bytes = await readFile(join(process.cwd(), "private", "game-demos", asset));
  headers.set("Content-Type", file[2] === "mp4" ? "video/mp4" : "image/webp");
  headers.set("Accept-Ranges", "bytes");
  const range = request.headers.get("range");
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    const start = match?.[1] ? Number(match[1]) : Math.max(0, bytes.length - Number(match?.[2]));
    const end = match?.[1] && match[2] ? Math.min(Number(match[2]), bytes.length - 1) : bytes.length - 1;
    if (!Number.isSafeInteger(start) || start > end) {
      headers.set("Content-Range", "bytes */" + bytes.length);
      return fail(416);
    }
    headers.set("Content-Range", "bytes " + start + "-" + end + "/" + bytes.length);
    headers.set("Content-Length", String(end - start + 1));
    return new Response(new Uint8Array(bytes.subarray(start, end + 1)), { status: 206, headers });
  }
  headers.set("Content-Length", String(bytes.length));
  return new Response(new Uint8Array(bytes), { headers });
}
