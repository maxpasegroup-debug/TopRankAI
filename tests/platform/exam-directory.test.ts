import { describe, expect, it } from "vitest";
import { directoryCategories, directoryRecords } from "@/data/exam-directory";
import { buildExamDirectory, canonicalExamCode, directoryHref, examHref, filterExamDirectory, findRegistrationExam } from "@/shared/exam-directory";
import type { PublicExam } from "@/server/platform/public";

const nda = { code: "NDA", id: "nda-live", name: "National Defence Academy", shortName: "NDA", categorySlug: "defence", category: "Defence", description: "Mathematics and general ability practice.", subjectNames: ["Mathematics"], parts: [{code:"MATH",name:"Mathematics",durationMinutes:30,totalQuestions:10,totalMarks:10,verified:true,sourceUrl:"https://upsc.gov.in",sections:[{name:"Math",subjectCode:"MATH",questionCount:10,mcqCount:10,marksPerQuestion:1,negativeMarks:0}]}] } as unknown as PublicExam;
const directory = buildExamDirectory([nda]);

describe("public exam discovery", () => {
  it("keeps unique codes, valid categories, and safe internal destinations for every entry", () => {
    expect(new Set(directoryRecords.map(exam => exam.code)).size).toBe(directoryRecords.length);
    for (const exam of directoryRecords) {
      expect(directoryCategories.some(category => category.slug === exam.category)).toBe(true);
      expect(examHref(exam.code)).toMatch(/^\/exams\/[a-z0-9_]+$/);
      expect(new URL(exam.officialUrl).protocol).toBe("https:");
    }
  });
  it("merges real preparation into discovery without enabling unprepared exams", () => {
    expect(directory.filter(exam => exam.preparation).map(exam => exam.code)).toEqual(["NDA"]);
    expect(directory.filter(exam => exam.code === "NDA")).toHaveLength(1);
    expect(directory.find(exam => exam.code === "KERALA_PSC")?.kind).toBe("family");
    expect(directory.find(exam => exam.code === "CA_FINAL")?.kind).toBe("qualification");
  });
  it("matches names, abbreviations and state words without substring false positives", () => {
    expect(filterExamDirectory(directory,{q:"nDa"}).exams.map(exam => exam.code)).toEqual(["NDA"]);
    expect(filterExamDirectory(directory,{q:"Kerala PSC"}).exams.map(exam => exam.code)).toEqual(["KERALA_PSC"]);
    expect(filterExamDirectory(directory,{q:"SSC CGL"}).exams.map(exam => exam.code)).toEqual(["SSC_CGL"]);
    expect(filterExamDirectory(directory,{q:"no-such-exam-zz"}).total).toBe(0);
  });
  it("combines category, state and preparation filters", () => {
    expect(filterExamDirectory(directory,{category:"civil-services-government",state:"Kerala"}).exams.map(exam => exam.code)).toEqual(["KERALA_PSC"]);
    expect(filterExamDirectory(directory,{mode:"preparation"}).exams.map(e=>e.code).sort()).toEqual(["AIIMS_NORCET","AISSEE","CUET","IBPS_RRB_OFFICE_ASSISTANT","IBPS_RRB_SCALE_I","ICAR_AICE_PHD","ICAR_AIEEA_PG","KERALA_PSC","LIC_AAO","NDA","SBI_JA","SBI_PO","UGC_NET"]);
    expect(filterExamDirectory(directory,{category:"law",mode:"preparation"}).total).toBe(0);
  });
  it("keeps a published guide without a supported pattern out of coaching results",()=>{expect(filterExamDirectory(buildExamDirectory([{...nda,parts:[]}]),{q:"NDA",mode:"preparation"}).total).toBe(0);});
  it("bounds pagination and preserves filters across navigation", () => {
    const first = filterExamDirectory(directory,{},12);
    const second = filterExamDirectory(directory,{page:"2"},12);
    expect(first.exams.some(exam => second.exams.some(other => other.code === exam.code))).toBe(false);
    expect(filterExamDirectory(directory,{page:"NaN"}).page).toBe(1);
    expect(filterExamDirectory(directory,{page:"-20"}).page).toBe(1);
    const last = filterExamDirectory(directory,{page:"999"});
    expect(last.page).toBe(last.pages);
    const url = new URL(directoryHref({q:"PSC",state:"Kerala",page:"3"},{category:"civil-services-psc"}),"https://toprankai.online");
    expect(url.searchParams.get("q")).toBe("PSC");
    expect(url.searchParams.get("state")).toBe("Kerala");
    expect(url.searchParams.has("page")).toBe(false);
    expect(directoryHref({category:"law"},{category:undefined})).toBe("/exams");
  });
  it("carries only published exam choices into registration and accepts historic aliases", () => {
    const groups = [{exams:[nda]}];
    expect(findRegistrationExam(groups,"upsc_nda")?.id).toBe("nda-live");
    expect(findRegistrationExam(groups,"NEET_PG")).toBeUndefined();
    expect(findRegistrationExam(groups,"/admin")).toBeUndefined();
    expect(canonicalExamCode("ugc_jam")).toBe("IIT_JAM");
  });
  it("includes commission families for all 28 states and Jammu and Kashmir", () => {
    expect(directoryRecords.filter(exam => exam.category === "civil-services-psc" && exam.state && exam.kind === "family")).toHaveLength(29);
  });
});
