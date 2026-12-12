import { beforeEach, expect, it, vi } from "vitest";
import sharp from "sharp";
import { GET, POST } from "@/app/api/uploads/avatar/route";

const upload = vi.hoisted(() => vi.fn());
vi.mock("@/server/storage", () => ({
  uploadAvatar: upload, storageStatus: () => ({ configured:true,provider:"private",missing:["configuration"] }),
}));
beforeEach(() => upload.mockReset());

function attempt(data: Uint8Array) {
  const form = new FormData();
  form.append("file",new Blob([new Uint8Array(data)],{type:"image/png"}),"photo.png");
  return POST(new Request("http://localhost/api/uploads/avatar",{method:"POST",body:form}));
}
it("reports only what the photo picker needs", async () => {
  expect(await (await GET()).json()).toEqual({configured:true,maxBytes:2097152});
});
it("bounds photo requests before reading and rejects unreadable images",async()=>{
  const large = new Request("http://localhost/api/uploads/avatar",{
    method:"POST", headers:{"Content-Length":"3000000"},body:""
  });
  expect((await POST(large)).status).toBe(413);
  expect((await attempt(Uint8Array.of(137,80,78,71,13,10,26,10,0))).status).toBe(415);
  expect(upload).not.toHaveBeenCalled();
});
it("keeps the storage key private and strips photo metadata",async()=>{
  upload.mockResolvedValue({provider:"private",url:"https://example.org/photo.webp",key:"private"});
  const bytes=await sharp({create:{width:900,height:180,channels:3,background:"white"}}).withMetadata().png().toBuffer();
  const response=await attempt(bytes);
  expect(response.status).toBe(201);
  expect(await response.json()).toEqual({url:"https://example.org/photo.webp"});
  const image=await sharp(upload.mock.calls[0][0].bytes).metadata();
  expect(image).toMatchObject({format:"webp",width:768});
  expect(image.exif).toBeUndefined();
},20000);
