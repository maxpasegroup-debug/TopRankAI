import { describe, expect, it } from "vitest";
import { sundayWindow, weeklyScore } from "@/shared/sunday-exam";

describe("Sunday competition", () => {
  it("opens and closes exactly at midnight in India", () => {
    expect(sundayWindow(new Date("2026-12-12T18:29:59.999Z"))).toEqual({
      open: false,
      next: "2026-12-13",
      latest: "2026-12-06",
    });
    expect(sundayWindow(new Date("2026-12-12T18:30:00Z"))).toEqual({
      open: true,
      next: "2026-12-13",
      latest: "2026-12-13",
    });
    expect(sundayWindow(new Date("2026-12-13T18:29:59.999Z")).open).toBe(true);
    expect(sundayWindow(new Date("2026-12-13T18:30:00Z"))).toEqual({
      open: false,
      next: "2026-12-20",
      latest: "2026-12-13",
    });
  });
  it("scores correct answers and accepts unanswered questions without a penalty", () => {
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
    expect(weeklyScore(questions, { one: "a" })).toBe(1);
    expect(weeklyScore(questions, {})).toBe(0);
    expect(weeklyScore(questions, { one: "", two: "b" })).toBe(1);
    for (const answers of [
      { one: "a", two: "x" },
      { one: "a", two: "b", three: "c" },
    ])
      expect(
        weeklyScore(questions, answers as Record<string, string>),
      ).toBeNull();
  });
});
