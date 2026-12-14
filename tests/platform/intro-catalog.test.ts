import { describe, expect, it } from "vitest";
import { directoryRecords } from "@/data/exam-directory";
import { introQuestions } from "@/server/platform/intro-catalog";

describe("introductory exam papers", () => {
  it("has six distinct scored questions for every listed exam", () => {
    for (const exam of directoryRecords) {
      const qs = introQuestions(exam.code);
      expect(qs, exam.code).toHaveLength(6);
      expect(new Set(qs.map(q => q.text)).size).toBe(6);
      for (const q of qs) {
        expect(new Set(q.options).size).toBe(4);
        expect(q.options[q.correct]).toBeTruthy();
        expect(q.explanation.length).toBeGreaterThan(16);
      }
    }
  });
  it("uses the selected exam's disciplines, including guide-only and legacy codes", () => {
    expect(introQuestions("AIIMS_NORCET").map(q => q.subject)).toContain("Nursing fundamentals");
    expect(introQuestions("KERALA_PSC").map(q => q.subject)).toContain("Kerala geography");
    expect(introQuestions("JEE_MAIN").map(q => q.subject)).toContain("Mathematics");
    expect(introQuestions("NEET_UG")).toEqual(introQuestions("NEET"));
    expect(introQuestions("NEET").map(q => q.subject)).toContain("Biology");
    expect(introQuestions("not-a-listed-exam")).toEqual([]);
  });
});
