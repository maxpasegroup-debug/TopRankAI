import { randomUUID } from "node:crypto";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client, S3ServiceException } from "@aws-sdk/client-s3";
import { getEnv } from "../env";

const required = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_PRIVATE_BUCKET"] as const;

export function r2Missing() {
  const env = getEnv();
  return required.filter(name => !env[name]);
}

let client: S3Client | undefined;
function storage() {
  const env = getEnv();
  if (r2Missing().length) throw new Error("File storage is temporarily unavailable.");
  client ??= new S3Client({
    region: "auto", endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: env.R2_ACCESS_KEY_ID!, secretAccessKey: env.R2_SECRET_ACCESS_KEY! },
  });
  return { client, bucket: env.R2_PRIVATE_BUCKET! };
}

export type MediaFolder = "avatars" | "brain-covers" | "brain-audio" | "feedback";

export function validMediaKey(key: string, folder: MediaFolder) {
  const segments = key.split("/");
  if (segments[0] !== folder || segments.length > 4 || segments.length < 2 ||
      !segments.slice(1,-1).every(s => /^(?:import|[0-9]{2,4})$/.test(s))) return false;
  const file = segments.at(-1)!;
  return folder === "brain-audio" ? /^[a-f0-9]{32,64}\.(?:mp3|ogg|wav)$/.test(file)
    : /^[a-f0-9]{32,64}\.(?:png|webp|jpe?g)$/i.test(file);
}

export async function writeMedia(key: string, bytes: Uint8Array, contentType: string) {
  const { client, bucket } = storage();
  await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: bytes, ContentType: contentType,
    CacheControl: "private, no-store" }), { abortSignal: AbortSignal.timeout(20_000) });
}

export async function removeMedia(key: string) {
  const { client, bucket } = storage();
  await client.send(new DeleteObjectCommand({Bucket: bucket, Key: key}), {abortSignal: AbortSignal.timeout(10_000)});
}

export async function uploadToR2(input: {
  folder: Exclude<MediaFolder,"feedback">; bytes: Uint8Array; contentType: string; extension: string;
}) {
  const key = input.folder + "/" + randomUUID().replace(/-/g, "") + "." + input.extension;
  if (!validMediaKey(key, input.folder)) throw new Error("Unsupported media format.");
  await writeMedia(key, input.bytes, input.contentType);
  const url = input.folder === "brain-audio" ? "r2:" + key : new URL("/api/media/" + key, getEnv().APP_URL).href;
  return { key, url };
}

export async function serveMedia(key: string, folder: MediaFolder, request: Request) {
  const headers = new Headers({ "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" });
  if (!validMediaKey(key, folder)) return new Response(null, {status: 404, headers});
  const range = folder === "brain-audio" ? request.headers.get("range") : null;
  if (range && !/^bytes=(?:\d+-\d*|-\d+)$/.test(range)) return new Response(null, {status: 416, headers});
  try {
    const {client, bucket} = storage();
    const object = await client.send(new GetObjectCommand({Bucket: bucket, Key: key, Range: range ?? undefined}), {abortSignal: request.signal});
    if (!object.Body) return new Response(null, {status: 502, headers});
    const extension = key.split(".").at(-1)!.toLowerCase();
    const types: Record<string,string> = {mp3:"audio/mpeg",ogg:"audio/ogg",wav:"audio/wav",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",png:"image/png"};
    headers.set("Content-Type",types[extension]);
    if (object.ContentLength !== undefined) headers.set("Content-Length",String(object.ContentLength));
    if (object.ContentRange) headers.set("Content-Range",object.ContentRange);
    if (folder === "brain-audio") headers.set("Accept-Ranges","bytes");
    if (folder === "avatars" || folder === "brain-covers") headers.set("Cache-Control","public, max-age=86400, immutable");
    return new Response(object.Body.transformToWebStream(), { status: object.ContentRange ? 206 : 200, headers });
  } catch (error) {
    const status = error instanceof S3ServiceException ? error.$metadata.httpStatusCode : undefined;
    return new Response(null, { status: status === 404 || status === 416 ? status : 503, headers });
  }
}
