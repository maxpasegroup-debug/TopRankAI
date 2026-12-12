import sharp from "sharp";
import { logger } from "@/server/logger";
import { NextResponse } from "next/server";
import { AVATAR_MAX_BYTES, detectImageType } from "@/server/storage/image";
import { storageStatus, uploadAvatar } from "@/server/storage";

export const runtime = "nodejs";

/**
 * Avatar upload endpoint.
 *
 * Registration happens before an account exists, so this endpoint cannot
 * require a session. It stays safe by accepting only real JPEG/PNG/WebP bytes
 * under 2 MB, storing them under a random name, and throttling each client.
 *
 * The in-memory throttle is per process: it stops accidental floods in a single
 * instance but is not a substitute for a shared limiter behind multiple
 * instances. The object key is random and unguessable, and files are public
 * reads only - there is no listing or overwrite surface.
 */

const WINDOW_MS = 10 * 60 * 1000;
const MAX_UPLOADS_PER_WINDOW = 10;
const attempts = new Map<string, number[]>();

function clientKey(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

function consume(key: string) {
  const now = Date.now();
  if (attempts.size >= 5000 && !attempts.has(key)) {
    for (const [id, times] of attempts) if (now - times[times.length - 1] >= WINDOW_MS) attempts.delete(id);
    if (attempts.size >= 5000) return { allowed:false as const, retryAfterSeconds:60 };
  }
  const recent = (attempts.get(key) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_UPLOADS_PER_WINDOW) {
    attempts.set(key, recent);
    return { allowed: false as const, retryAfterSeconds: Math.ceil((WINDOW_MS - (now - recent[0])) / 1000) };
  }
  recent.push(now);
  attempts.set(key, recent);
  return { allowed: true as const };
}

export async function GET() {
  const status = storageStatus();
  return NextResponse.json({
    configured: status.configured,
    maxBytes: AVATAR_MAX_BYTES,
  });
}

export async function POST(request: Request) {
  if (!storageStatus().configured) {
    return NextResponse.json(
      { error: "Image uploads are temporarily unavailable.", code: "STORAGE_NOT_CONFIGURED" },
      { status: 503 },
    );
  }

  if (request.headers.get("sec-fetch-site") === "cross-site") return new Response(null, { status: 403 });
  const limit = consume(clientKey(request));
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many uploads. Try again shortly.", code: "RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  let form: FormData;
  try {
    const maxBytes = AVATAR_MAX_BYTES + 16 * 1024;
    const tooLarge = () => NextResponse.json({error:"Choose an image under 2 MB.", code:"TOO_LARGE"}, {status:413});
    if (Number(request.headers.get("content-length")) > maxBytes) return tooLarge();
    const reader = request.body?.getReader();
    if (!reader) throw new Error();
    let length = 0;
    const chunks: Uint8Array[] = [];
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      length += value.length;
      if (length > maxBytes) { await reader.cancel(); return tooLarge(); }
      chunks.push(value);
    }
    form = await new Response(Buffer.concat(chunks), { headers: {
      "Content-Type": request.headers.get("content-type") || "",
    }}).formData();
  } catch {
    return NextResponse.json({ error: "Choose an image and try again.", code: "BAD_REQUEST" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose an image to upload.", code: "BAD_REQUEST" }, { status: 400 });
  }
  if (file.size === 0) {
    return NextResponse.json({ error: "That file is empty.", code: "BAD_REQUEST" }, { status: 400 });
  }
  if (file.size > AVATAR_MAX_BYTES) {
    return NextResponse.json(
      { error: `Images must be ${Math.round(AVATAR_MAX_BYTES / (1024 * 1024))} MB or smaller.`, code: "TOO_LARGE" },
      { status: 413 },
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const image = detectImageType(bytes);
  if (!image) {
    return NextResponse.json(
      { error: "Only JPEG, PNG or WebP images are accepted.", code: "INVALID_TYPE" },
      { status: 415 },
    );
  }

  let clean: Buffer;
  try {
    clean = await sharp(bytes, { limitInputPixels: 25_000_000, failOn:"warning" })
      .rotate().resize(768,768,{fit:"inside",withoutEnlargement:true}).webp({quality:85}).toBuffer();
  } catch {
    return NextResponse.json({error:"Choose a smaller, readable JPEG, PNG or WebP image.",code:"INVALID_IMAGE"}, {status:415});
  }
  try {
    const uploaded = await uploadAvatar({ bytes:clean, contentType:"image/webp", extension:"webp" });
    return NextResponse.json({ url: uploaded.url }, { status: 201 });
  } catch {
    logger.warn("Profile photo upload failed");
    return NextResponse.json(
      { error: "The image could not be stored. Please try again.", code: "UPLOAD_FAILED" },
      { status: 502 },
    );
  }
}
