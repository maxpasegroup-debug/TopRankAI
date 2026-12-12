import { describe, expect, it } from "vitest";
import { sundayWindow, weeklyScore } from "@/shared/sunday-exam";

describe("Sunday competition", () => {
  it("changes the competition at 10 AM Sunday in India", () => {
    expect(sundayWindow(new Date("2026-12-13T04:29:59.999Z"))).toEqual({
      open: false,
      next: "2026-12-13",
      latest: "2026-12-06",
    });
    expect(sundayWindow(new Date("2026-12-13T04:30:00Z"))).toEqual({
      open: true,
      next: "2026-12-20",
      latest: "2026-12-13",
    });
    expect(sundayWindow(new Date("2026-12-13T18:29:59.999Z")).open).toBe(true);
    expect(sundayWindow(new Date("2026-12-13T18:30:00Z"))).toEqual({
      open: false,
      next: "2026-12-20",
      latest: "2026-12-13",
    });
  });
  it("requires all answers and scores wrong answers zero", () => {
    const choices = [
      { id: "a", text: "First" },
      { id: "b", text: "Second" },
    ];
    const questions = [
      { id: "one", text: "1?", choices, correctId: "a" },
      { id: "two", text: "2?", choices, correctId: "b" },
    ];
    expect(weeklyScore(questions, { one: "a", two: "b" })).toBe(2);
    expect(weeklyScore(questions, { one: "b", two: "a" })).toBe(0);
    expect(weeklyScore(questions, { one: "a" })).toBeNull();
    expect(weeklyScore(questions, {})).toBeNull();
    expect(weeklyScore(questions, { one: "", two: "b" })).toBeNull();
    for (const answers of [
      { one: "a", two: "x" },
      { one: "a", two: "b", three: "c" },
    ])
      expect(
        weeklyScore(questions, answers as Record<string, string>),
      ).toBeNull();
  });
});
