import { afterEach, expect, it, vi } from "vitest";
import { publicMessage, StudyMessage } from "@/server/platform/public-message";
import { getSyllabusDocuments } from "@/server/platform/syllabus-sources";
import { readPastPaper, refreshExamSources } from "@/server/platform/official-monitor";
import manifest from "../../syllabus/sources.json";

const db = vi.hoisted(() => ({
  exam: { findUniqueOrThrow:vi.fn() },
  syllabusSource:{ findMany:vi.fn(), findUnique:vi.fn(), upsert:vi.fn() },
}));
vi.mock("@/server/db", () => ({prisma:db}));
vi.mock("server-only",()=>({}));
vi.mock("@/server/platform/discover-paper-format",()=>({discoverPaperFormat:vi.fn()}));
afterEach(()=>{vi.unstubAllGlobals();vi.clearAllMocks();});

it("accepts an answer table without the word question and verifies the official link on short notices",async()=>{
  const title="Final Answer Keys";
  const url="https://exam.example/notice";
  const hosts=new Set(["exam.example","files.example"]);
  const table=Buffer.from("Final Answer Key Q.No Ans "+ "1 2 3 4 ".repeat(50));
  expect(await readPastPaper(table,title,url,hosts)).toMatchObject({format:"HTML",content:table.toString().trim()});
  const notice=(link:string)=>readPastPaper(Buffer.from('<main><a href="'+link+'">Final Answer Keys</a></main>'),title,url,hosts);
  await expect(notice("https://files.example/result.pdf")).resolves.toMatchObject({content:expect.stringContaining("https://files.example/result.pdf")});
  await expect(notice("https://other.example/result.pdf")).rejects.toThrow("No exam content");
  await expect(notice("http://files.example/result.pdf")).rejects.toThrow("No exam content");
});

it("imports a pinned HTML syllabus without requiring it to be a PDF",async()=>{
  const source=manifest.find(s=>s.examCode==="UCEED")!;
  db.exam.findUniqueOrThrow.mockResolvedValue({id:"design",code:source.examCode,officialUrl:null});
  db.syllabusSource.findUnique.mockResolvedValue(null);
  vi.stubGlobal("fetch",vi.fn(async()=>new Response("<main>Syllabus "+"visual reasoning ".repeat(30)+"</main>")));
  await refreshExamSources("design");
  expect(db.syllabusSource.upsert).toHaveBeenCalledWith(expect.objectContaining({create:expect.objectContaining({kind:"SYLLABUS",format:"HTML",status:"IMPORTED"})}));
});

it("only displays messages written for students",()=>{
  expect(publicMessage(new Error("database detail"),"Please retry")).toBe("Please retry");
  expect(publicMessage(new StudyMessage("Choose an exam"),"Please retry")).toBe("Choose an exam");
});
it("uses a newly imported syllabus in place of a longer archived copy",async()=>{
  const pinned=manifest.find(s=>s.examCode==="NEET")!;
  const updated={url:pinned.url,label:"Updated syllabus",content:"Replacement text",contentHash:"changed"};
  db.syllabusSource.findMany.mockResolvedValue([updated]);
  expect(await getSyllabusDocuments("new",null,"NEET")).toEqual([updated]);
});
it("uses a newer edition when the authority moves the same syllabus to another address",async()=>{
  const replacement={url:"https://example.org/syllabus-2027.pdf",label:"Syllabus for NEET (UG) 2027",content:"New content",contentHash:"changed"};
  const separate={...replacement,url:"https://example.org/other",label:"Physics syllabus 2026"};
  db.syllabusSource.findMany.mockResolvedValue([replacement,separate]);
  expect(await getSyllabusDocuments("moved",null,"NEET")).toEqual([replacement,separate]);
});
it("does not count a past-paper page as a successful syllabus check",async()=>{
  const home="https://www.keralapsc.gov.in/";
  db.exam.findUniqueOrThrow.mockResolvedValue({id:"psc",code:"KERALA_PSC",officialUrl:home});
  db.syllabusSource.findUnique.mockResolvedValue(null);
  const fetchPage=vi.fn(async (raw: URL)=>{
    const url=String(raw);
    if (url===home) return new Response('<a href="/past">Question papers</a>');
    if(url===home+"past") return new Response("Question papers ".repeat(40));
    return new Response(null,{status:503});
  });
  vi.stubGlobal("fetch",fetchPage);
  await expect(refreshExamSources("psc")).rejects.toThrow(/syllabus/);
  expect(fetchPage.mock.calls.some(([url])=>String(url).startsWith(home+"sites/"))).toBe(true);
  expect(db.syllabusSource.upsert).toHaveBeenCalledWith(expect.objectContaining({create:expect.objectContaining({kind:"PYQ",status:"IMPORTED"})}));
});
