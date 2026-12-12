import { afterEach, expect, it, vi } from "vitest";
import { badgeNotices } from "@/server/platform/badge-alerts";
import { publicMessage, StudyMessage } from "@/server/platform/public-message";
import { getSyllabusDocuments } from "@/server/platform/syllabus-sources";
import { refreshExamSources } from "@/server/platform/official-monitor";
import manifest from "../../syllabus/sources.json";

const db = vi.hoisted(() => ({
  exam: { findUniqueOrThrow:vi.fn() },
  syllabusSource:{ findMany:vi.fn(), findUnique:vi.fn(), upsert:vi.fn() },
}));
vi.mock("@/server/db", () => ({prisma:db}));
vi.mock("server-only",()=>({}));
vi.mock("@/server/platform/discover-paper-format",()=>({discoverPaperFormat:vi.fn()}));
afterEach(()=>{vi.unstubAllGlobals();vi.clearAllMocks();});

it("announces new achievements once per user, without replaying past records",()=>{
  const now = "2026-12-13T10:00:00.000Z";
  const dates = new Set([now]);
  const badge = {code:"pulse-1",title:"First solve",description:"Complete one game.",earnedAt:now};
  const result = badgeNotices("a",dates,[badge,{...badge,earnedAt:null},{...badge,earnedAt:"2026-01-01"}]);
  expect(result).toHaveLength(1);
  expect(result[0]).toMatchObject({type:"ACHIEVEMENT",userId:"a",href:"/app/achievements"});
  expect(badgeNotices("a",dates,[badge])[0].id).toBe(result[0].id);
  expect(badgeNotices("b",dates,[badge])[0].id).not.toBe(result[0].id);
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
