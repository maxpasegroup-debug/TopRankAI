import {questFor} from "@/shared/audio-quests";
import { detectImageType, AVATAR_MAX_BYTES } from "@/server/storage/image";
import { getCurrentUser } from "@/server/auth/session";
import { requireAuthOrigin } from "@/server/auth/request-security";
import { storageStatus } from "@/server/storage";
import { removeMedia, uploadToR2 } from "@/server/storage/r2";
import { prisma } from "@/server/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
const limit = 26 * 1024 * 1024;
export async function POST(req: Request) {
  try {
    requireAuthOrigin(req);
  } catch {
    return Response.json({ message: "Invalid origin." }, { status: 403 });
  }
  const actor = await getCurrentUser();
  if (actor?.role !== "PLATFORM_ADMIN")
    return Response.json(
      { message: "Administrator access required." },
      { status: 403 },
    );
  const size = Number(req.headers.get("content-length"));
  if (
    !size ||
    size > limit ||
    !req.headers.get("content-type")?.startsWith("multipart/form-data")
  )
    return Response.json(
      { message: "Choose an audio file smaller than 23 MB." },
      { status: 413 },
    );
  const data = await req.formData();
  const input = z
    .object({
      title: z.string().trim().min(2).max(140),
      topic: z.string().trim().min(2).max(100),
      language: z.string().trim().min(2).max(60),
      seconds: z.coerce.number().int().min(0).max(86400).default(0),
    })
    .safeParse(Object.fromEntries(data));
  const file = data.get("file");
  if (
    !input.success || !questFor(input.data.topic,input.data.title) ||
    !(file instanceof File) ||
    !file.size ||
    file.size > 23 * 1024 * 1024
  )
    return Response.json(
      {
        message: "Select a quest, category, language and a recording under 23 MB.",
      },
      { status: 400 },
    );
  const bytes = Buffer.from(await file.arrayBuffer());
  const tag = (a: number, b: number) => bytes.toString("ascii", a, b);
  const media =
    tag(0, 3) === "ID3" || (bytes[0] === 255 && (bytes[1] & 224) === 224)
      ? ["mp3", "audio/mpeg"]
      : tag(0, 4) === "RIFF" && tag(8, 12) === "WAVE"
        ? ["wav", "audio/wav"]
        : tag(0, 4) === "OggS"
          ? ["ogg", "audio/ogg"]
          : null;
  if (!media)
    return Response.json(
      { message: "Choose a valid MP3, WAV or OGG recording." },
      { status: 400 },
    );
  const cover = data.get("thumbnail");
  let image: {bytes:Uint8Array;extension:string;contentType:string}|null=null;
  if (cover instanceof File && cover.size) {
    if (cover.size > AVATAR_MAX_BYTES) return Response.json({message:"Choose a cover image up to 2 MB."},{status:400});
    const coverBytes = new Uint8Array(await cover.arrayBuffer());
    const type = detectImageType(coverBytes);
    if (!type) return Response.json({message:"Use a JPEG, PNG or WebP cover."},{status:400});
    image = {bytes:coverBytes,extension:type.extension,contentType:type.mime};
  }
  if (!storageStatus().configured)
    return Response.json(
      {
        message:
          "Media storage is unavailable. Check the configured storage provider.",
      },
      { status: 503 },
    );
  const uploaded: { key: string; url: string }[] = [];
  try {
    const object = { bytes, extension: media[0], contentType: media[1] };
    const stored = await uploadToR2({...object,folder:"brain-audio"});
    uploaded.push(stored);
    const thumbnail = image ? await uploadToR2({...image,folder:"brain-covers"}) : null;
    if (thumbnail) uploaded.push(thumbnail);
    await prisma.studioRecording.create({
      data: {
        ...input.data,
        url: stored.url,
        thumbnailUrl: thumbnail?.url ?? null,
        published: data.get("published") === "on",
      },
    });
    uploaded.length = 0;
    revalidatePath("/admin/brain");
    revalidatePath("/app/brain");
    return Response.json({ ok: true });
  } catch {
    await Promise.allSettled(uploaded.map(async item => {
      const row = await prisma.studioRecording.findFirst({ where: { OR: [{ url: item.url }, { thumbnailUrl: item.url }] }, select: { id: true } });
      if (!row) await removeMedia(item.key);
    }));
    return Response.json(
      {
        message:
          "Couldn’t save this recording. Check the library before retrying.",
      },
      { status: 503 },
    );
  }
}
