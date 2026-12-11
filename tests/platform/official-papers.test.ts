import { describe, expect, it, vi } from "vitest";
import type { PaperPreparation } from "@/generated/prisma/client";
import { examPatterns } from "../../prisma/platform-seed/patterns";
import { readExamPattern, supportsFullPaper, keralaDegreePrelim } from "@/server/platform/patterns";
import { eligibleRepeat, type QuestionExposure } from "@/server/platform/question-history";
import { examSelectionSchema } from "@/server/platform/validation";
vi.mock("@/server/db",()=>({prisma:{}}));

describe("official paper rules", () => {
  it("requires the whole NEET blueprint and reconciles question types and marks", () => {
    const part = examPatterns.NEET.parts[0];
    expect(supportsFullPaper(part,"NEET")).toBe(true);
    expect(part.sections.map(s=>[s.questionCount,s.marksPerQuestion,s.negativeMarks])).toEqual([[45,4,1],[45,4,1],[90,4,1]]);
    expect([part.totalQuestions,part.durationMinutes,part.totalMarks]).toEqual([180,180,720]);
    expect(supportsFullPaper({...part,totalQuestions:90},"NEET")).toBe(false);
    expect(supportsFullPaper(examPatterns.UCEED.parts[0],"UCEED")).toBe(false);
    expect(supportsFullPaper(examPatterns.JEE_MAIN.parts[0],"JEE_MAIN")).toBe(true);
    expect(supportsFullPaper(keralaDegreePrelim,"KERALA_PSC")).toBe(true);
    expect(keralaDegreePrelim.sections[0].negativeMarks).toBe(1/3);
    expect(readExamPattern(examPatterns.UPSC_CSE)?.parts[0].sections[0].negativeMarks).toBe(2/3);
  });
  it("only reuses a compatible question after a full intervening week, even after a repeat", () => {
    const job={day:"2026-12-11",written:0,quantity:6,kind:"SINGLE_CHOICE"} as PaperPreparation;
    const q:QuestionExposure={id:"q",text:"stem",lastDay:"2026-12-03",type:"SINGLE_CHOICE",difficulty:"EASY",subjectId:"s",category:"Physics",reviewed:true};
    expect(eligibleRepeat([q],job,"s","Physics","EASY")).toBe(q);
    for(const date of ["2026-12-04","2026-12-10","2026-12-11"]) expect(eligibleRepeat([{...q,lastDay:date}],job,"s","Physics","EASY")).toBeUndefined();
    expect(eligibleRepeat([q],{...job,quantity:4},"s","Physics","EASY")).toBeUndefined();
    expect(eligibleRepeat([q],{...job,written:1},"s","Physics","EASY")).toBeUndefined();
  });
  it("applies the same seven-day boundary to submissions for every exam", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-12-11T12:30:00Z"));
      for (const examId of ["neet","psc","jee"]) {
        const value={examId,targetYear:2026,level:"BEGINNER",dailyMinutes:30};
        expect(examSelectionSchema.safeParse({...value,targetDate:"2026-12-17"}).success).toBe(false);
        expect(examSelectionSchema.safeParse({...value,targetDate:"2026-12-18"}).success).toBe(true);
      }
    } finally {vi.useRealTimers();}
  });
});
