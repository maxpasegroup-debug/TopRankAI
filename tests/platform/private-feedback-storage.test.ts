import { afterEach, describe, expect, it, vi } from "vitest";
import { normaliseFeedbackImage } from "@/server/storage/feedback-images";
import { serveMedia, writeMedia, validMediaKey } from "@/server/storage/r2";
import sharp from "sharp";

const {send} = vi.hoisted(() => ({send: vi.fn()}));
vi.mock("@aws-sdk/client-s3", async importOriginal => ({
  ...await importOriginal<typeof import("@aws-sdk/client-s3")>(),
  S3Client: class { send = send; },
}));
vi.mock("@/server/env", () => ({ getEnv: () => process.env }));

function privateBucket() {
  vi.stubEnv("R2_PRIVATE_BUCKET", "toprank-private");
  vi.stubEnv("R2_ACCOUNT_ID", "test-account");
  vi.stubEnv("R2_ACCESS_KEY_ID", "example");
  vi.stubEnv("R2_SECRET_ACCESS_KEY", "example-secret");

}
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

describe("learner feedback attachments", () => {
  it("normalises real images and rejects mislabeled files", async () => {
    const png = await sharp({ create: { width: 20, height: 10, channels: 3, background: "#654321" } }).png().toBuffer();
    const image = await normaliseFeedbackImage(new File([new Uint8Array(png)], "report.png", { type: "image/png" }));
    expect((await sharp(image.bytes).metadata()).format).toBe("webp");
    expect(image.digest).toHaveLength(64);
    await expect(normaliseFeedbackImage(new File(["text"], "report.png", { type: "image/png" }))).rejects.toThrow();
  });
  it("stores private objects and reads them using server credentials", async () => {
    privateBucket();
    const key = "feedback/" + "a".repeat(32) + ".webp";
    send.mockResolvedValueOnce({});
    await writeMedia(key, new Uint8Array([1,2]), "image/webp");
    expect(send.mock.calls[0][0].input).toMatchObject({Bucket:"toprank-private",Key:key,CacheControl:"private, no-store"});
    send.mockResolvedValueOnce({Body:{transformToWebStream:()=>new ReadableStream({start(c){c.close()}})}});
    const response = await serveMedia(key,"feedback",new Request("https://example.test/"));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });
  it("keeps the public media route out of feedback and paid audio folders", () => {
    const id = "b".repeat(32);
    expect(validMediaKey("feedback/"+id+".webp","avatars")).toBe(false);
    expect(validMediaKey("brain-audio/"+id+".mp3","brain-covers")).toBe(false);
    expect(validMediaKey("avatars/import/"+id+".png","avatars")).toBe(true);
  });
  it("supports seeking in gated recordings",async () => {
    privateBucket();
    const key = "brain-audio/"+"a".repeat(32)+".mp3";
    send.mockResolvedValueOnce({Body:{transformToWebStream:()=>new ReadableStream({start(c){c.close()}})},ContentRange:"bytes 10-15/50",ContentLength:6});
    const res=await serveMedia(key,"brain-audio",new Request("https://example.test/",{headers:{Range:"bytes=10-15"}}));
    expect(res.status).toBe(206);expect(res.headers.get("Content-Range")).toBe("bytes 10-15/50");
    expect(send.mock.calls[0][0].input.Range).toBe("bytes=10-15");
  });
});
