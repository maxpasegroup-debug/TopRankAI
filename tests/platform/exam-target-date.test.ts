import { describe, expect, it } from "vitest";
import { earliestExamDate } from "@/shared/exam-target-date";

describe("learner target dates", () => {
  it.each([
    ["2026-12-11T10:00:00Z", "2026-12-18"],
    ["2026-12-25T18:29:59Z", "2027-01-01"],
    ["2026-12-25T18:30:00Z", "2027-01-02"],
    ["2028-02-22T12:00:00Z", "2028-02-29"],
  ])("adds seven calendar days in IST at %s", (now, expected) => {
    expect(earliestExamDate(new Date(now))).toBe(expected);
  });
});
