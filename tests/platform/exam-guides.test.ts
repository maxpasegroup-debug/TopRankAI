import { describe, expect, it } from "vitest";
import { directoryCategories, directoryRecords, type DirectoryRecord } from "@/data/exam-directory";
import { getExamGuide } from "@/data/exam-guides";

function record(code: string): DirectoryRecord {
  const exam = directoryRecords.find((item) => item.code === code);
  if (!exam) throw new Error(`Missing directory fixture: ${code}`);
  return exam;
}

describe("public exam guides", () => {
  it("gives every directory record substantive content and valid HTTPS references", () => {
    expect(directoryRecords.length).toBeGreaterThanOrEqual(181);
    const knownCodes = new Set([...directoryRecords.map((exam) => exam.code), "GATE_CS"]);
    for (const exam of directoryRecords) {
      const guide = getExamGuide(exam);
      expect(guide.audience.length, exam.code).toBeGreaterThan(25);
      expect(guide.outcome.length, exam.code).toBeGreaterThan(30);
      expect(guide.stages.length, exam.code).toBeGreaterThanOrEqual(3);
      expect(guide.syllabus.length, exam.code).toBeGreaterThanOrEqual(3);
      expect(guide.studyPlan.length, exam.code).toBeGreaterThanOrEqual(3);
      expect(guide.faqs.length, exam.code).toBeGreaterThanOrEqual(2);
      expect(guide.sources.length, exam.code).toBeGreaterThan(0);
      for (const source of guide.sources) {
        const url = new URL(source.url);
        expect(url.protocol, exam.code).toBe("https:");
        expect(url.username, exam.code).toBe("");
        expect(source.title.length, exam.code).toBeGreaterThan(5);
      }
      for (const related of guide.relatedCodes) {
        expect(knownCodes.has(related), `${exam.code} has unknown related code ${related}`).toBe(true);
        expect(related, exam.code).not.toBe(exam.code);
      }
    }
  });

  it("keeps all 18 category fallbacks explicitly separate from an individual exam syllabus", () => {
    expect(directoryCategories).toHaveLength(18);
    const audiences = new Set<string>();
    for (const category of directoryCategories) {
      const example = directoryRecords.find((exam) => exam.category === category.slug)!;
      const guide = getExamGuide({ ...example, code: "UNVERIFIED_TEST_RECORD", name: "Unverified test record", kind: "exam" });
      expect(guide.contentLevel, category.slug).toBe("category");
      expect(guide.scopeNote, category.slug).toContain("not a verified paper pattern");
      expect(guide.scopeNote, category.slug).toContain("Unverified test record");
      expect(guide.sources).toEqual([{ title: `${example.authority}: official information`, url: example.officialUrl }]);
      audiences.add(guide.audience);
    }
    expect(audiences.size).toBe(18);
  });

  it("treats Kerala PSC as a family with post-specific requirements, not one universal paper", () => {
    const guide = getExamGuide(record("KERALA_PSC"));
    expect(guide.contentLevel).toBe("family");
    expect(guide.scopeNote).toContain("not a single syllabus");
    expect(guide.keyFacts.some((fact) => /category number/.test(fact.value))).toBe(true);
    expect(guide.stages.map((stage) => stage.body).join(" ")).toContain("post-specific");
    expect(JSON.stringify(guide)).not.toContain("Preparation available");
  });

  it("separates undergraduate NEET science from postgraduate medical knowledge", () => {
    const ug = getExamGuide(record("NEET"));
    const pg = getExamGuide(record("NEET_PG"));
    expect(ug.audience).toContain("undergraduate");
    expect(pg.audience).toContain("medical graduates");
    expect(ug.syllabus.map((section) => section.title)).toContain("Biology");
    expect(pg.syllabus.map((section) => section.title)).toContain("Clinical integration");
    expect(pg.stages[0].body).toContain("internship");
    expect(getExamGuide({ ...record("NEET"), code: "NEET_UG" }).syllabus).toEqual(ug.syllabus);
  });

  it("does not apply the UG CLAT guide to the postgraduate law examination", () => {
    const ug = getExamGuide(record("CLAT"));
    const pg = getExamGuide({ ...record("CLAT"), code: "CLAT_PG", name: "CLAT PG" });
    expect(ug.scopeNote).toContain("UG CLAT");
    expect(ug.keyFacts.some((fact) => fact.value === "Undergraduate CLAT")).toBe(true);
    expect(pg.contentLevel).toBe("category");
    expect(pg.scopeNote).toContain("not a verified paper pattern");
    expect(pg).not.toEqual(ug);
  });

  it("gives the published GATE CS pathway its own subject map", () => {
    const generic = getExamGuide(record("GATE"));
    const cs = getExamGuide({ ...record("GATE"), code: "GATE_CS", name: "GATE Computer Science" });
    expect(cs.contentLevel).toBe("exam");
    expect(cs.keyFacts.some((fact) => fact.value === "CS")).toBe(true);
    expect(cs.syllabus.flatMap((section) => section.topics)).toContain("Operating systems");
    expect(cs.syllabus).not.toEqual(generic.syllabus);
    expect(cs.studyPlan.some((step) => step.body.includes("revised 2027"))).toBe(true);
  });

  it("supports historic NDA and CUET codes without changing the guide's scope", () => {
    expect(getExamGuide({ ...record("NDA"), code: "upsc_nda" })).toEqual(getExamGuide(record("NDA")));
    expect(getExamGuide({ ...record("CUET"), code: "CUET_UG" })).toEqual(getExamGuide(record("CUET")));
    const postgraduate = getExamGuide(record("CUET_PG"));
    expect(postgraduate.contentLevel).toBe("category");
    expect(postgraduate.scopeNote).toContain("not a verified paper pattern");
  });
});
