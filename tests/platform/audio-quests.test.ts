import {it,expect,vi,beforeEach} from "vitest";
import {POST} from "@/app/api/admin/brain/audio/route";
import {audioCategories} from "@/shared/audio-categories";
import {quests} from "@/shared/audio-quests";

const m=vi.hoisted(()=>({upload:vi.fn(),create:vi.fn(),auth:vi.fn()}));
vi.mock("@/server/auth/session",()=>({getCurrentUser:m.auth}));
vi.mock("@/server/auth/request-security",()=>({requireAuthOrigin:()=>{}}));
vi.mock("@/server/storage",()=>({storageStatus:()=>({configured:true})}));
vi.mock("@/server/storage/r2",()=>({uploadToR2:m.upload,removeMedia:vi.fn()}));
vi.mock("@/server/db",()=>({prisma:{studioRecording:{create:m.create}}}));
vi.mock("next/cache",()=>({revalidatePath:vi.fn()}));
beforeEach(()=>{
  vi.clearAllMocks();
  m.auth.mockResolvedValue({role:"PLATFORM_ADMIN"});
  m.upload.mockImplementation(async ({folder})=>({key:folder+"/test",url:"stored/"+folder}));
});
function upload(cover?:File,title=quests.focus[0]){
  const data=new FormData();
  data.set("topic",audioCategories[0][1]);
  data.set("title",title);
  data.set("language","English");
  data.set("seconds","85");
  data.set("file",new File(["ID3-test"],"quest.mp3"));
  if(cover)data.set("thumbnail",cover);
  return POST(new Request("https://example.com/api/admin/brain/audio",{method:"POST",body:data,headers:{"content-length":"1280"}}));
}
it("uses the quest artwork without requiring an uploaded cover",async()=>{
  expect((await upload(new File([],""))).status).toBe(200);
  expect(m.upload).toHaveBeenCalledTimes(1);
  expect(m.create).toHaveBeenCalledWith({data:expect.objectContaining({thumbnailUrl:null,seconds:85,published:false,title:quests.focus[0]})});
});
it("accepts custom image bytes and rejects mislabeled files and mismatched quests",async()=>{
  expect((await upload(new File(["invalid"],"cover.jpg"))).status).toBe(400);
  expect((await upload(undefined,quests.memory[0])).status).toBe(400);
  expect(m.upload).not.toHaveBeenCalled();
  expect((await upload(new File([new Uint8Array([255,216,255,224])],"cover.jpg"))).status).toBe(200);
  expect(m.create).toHaveBeenCalledWith({data:expect.objectContaining({thumbnailUrl:"stored/brain-covers"})});
});
it("only accepts a recording from the platform admin",async()=>{
  m.auth.mockResolvedValueOnce({role:"STUDENT"});
  expect((await upload()).status).toBe(403);
  expect(m.upload).not.toHaveBeenCalled();
});
