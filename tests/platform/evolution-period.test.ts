import { describe, it, expect } from "vitest";
import { evolutionSeries } from "@/shared/evolution";
const dayOf = (d: Date) => d.toISOString().slice(0, 10);
function row(stamp: string, correctCount: number, incorrectCount: number) {
  return {
    submittedAt: new Date(stamp),
    correctCount,
    incorrectCount,
    unansweredCount: 0,
    timeTakenSeconds: 60,
  };
}
describe("learner evolution", () => {
  const results = [
    row("2026-12-09T12:00Z", 4, 0),
    row("2026-12-10T07:00Z", 1, 0),
    row("2026-12-10T11:00Z", 1, 2),
  ];
  it("updates today's weighted accuracy after each paper", () => {
    const report = evolutionSeries(
      results,
      dayOf,
      "2026-12-10",
      "2026-12-10",
      true,
    );
    expect(report.points.map((p) => p.accuracy)).toEqual([100, 50]);
    expect(report.answered).toBe(4);
  });
  it("combines papers within the same local reporting day", () => {
    const report = evolutionSeries(
      results,
      dayOf,
      "2026-12-01",
      "2026-12-10",
      false,
    );
    expect(report.points.map((p) => [p.papers, p.accuracy])).toEqual([
      [1, 100],
      [2, 50],
    ]);
  });
});
