import { createHash } from "node:crypto";
import sharp from "sharp";
import { detectImageType } from "./image";
import { maxFeedbackImageBytes } from "@/shared/learner-feedback";

export async function normaliseFeedbackImage(file: File) {
  if (!file.size || file.size > maxFeedbackImageBytes) throw new Error("Image size");
  const source = Buffer.from(await file.arrayBuffer());
  if (!detectImageType(source)) throw new Error("Image type");
  const bytes = await sharp(source, { limitInputPixels: 24_000_000, failOn: "error" }).rotate()
    .resize({ width: 2560, height: 2560, fit: "inside", withoutEnlargement: true }).webp({ quality: 88 }).toBuffer();
  return { bytes: new Uint8Array(bytes), digest: createHash("sha256").update(source).digest("hex") };
}
