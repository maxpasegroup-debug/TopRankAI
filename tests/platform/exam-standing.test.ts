import { describe, expect, it } from "vitest";
import { asksForStanding, paperStanding } from "@/shared/exam-standing";

describe("EVA's first-paper assessment", () => {
  it("distinguishes paper score from accuracy on attempted questions", () => {
    const verdict = paperStanding({ correctCount: 1, incorrectCount: 1, unansweredCount: 4, scorePercent: 12.5, marks: 3, maxMarks: 24 }, true);
    expect(verdict).toContain("first paper");
    expect(verdict).toContain("3 of 24 marks with 1 correct, 1 incorrect and 4 unanswered");
    expect(verdict).toContain("accuracy on attempted questions was 50%");
    expect(verdict).toContain("solve confidently");
  });

  it("explains a fully unanswered first paper without suggesting measured accuracy", () => {
    const verdict = paperStanding({ correctCount: 0, incorrectCount: 0, unansweredCount: 5, scorePercent: 0, marks: 0, maxMarks: 20 }, true);
    expect(verdict).toContain("5 unanswered");
    expect(verdict).toContain("no attempted answers");
    expect(verdict).not.toContain("0% accuracy");
  });

  it.each(["Where am I now?", "Where do I currently stand?", "Am I exam ready?", "Will I pass?"])("recognizes a readiness question: %s", question => {
    expect(asksForStanding(question)).toBe(true);
  });
});
