import { describe, expect, it } from "vitest";
import { generalRankingPaper } from "@/server/platform/general-ranking-paper";
import { weeklyScore } from "@/shared/sunday-exam";
import { pageWindow } from "@/shared/page-window";

describe("general ranking papers", () => {
  it("freezes fifty distinct, scorable questions even with an empty exam bank", () => {
    for (const day of ["general-practice-1", "2026-12-13", "2026-12-20"]) {
      const paper = generalRankingPaper(day);
      expect(paper).toHaveLength(50);
      expect(new Set(paper.map((q) => q.text)).size).toBe(50);
      expect(new Set(paper.map((q) => q.id)).size).toBe(50);
      expect(
        paper.every((q) => new Set(q.choices.map((c) => c.text)).size === 4),
      ).toBe(true);
      expect(
        weeklyScore(
          paper,
          Object.fromEntries(paper.map((q) => [q.id, q.correctId])),
        ),
      ).toBe(50);
      expect(generalRankingPaper(day)).toEqual(paper);
    }
  });
});
describe("compact question navigation", () => {
  it("retains the active and end pages with at most four numbered links", () => {
    for (let count = 1; count <= 50; count++)
      for (let current = 1; current <= count; current++) {
        const pages = pageWindow(current, count);
        expect(pages).toContain(current);
        expect(pages[0]).toBe(1);
        expect(pages.at(-1)).toBe(count);
        expect(
          pages.filter((n) => typeof n === "number").length,
        ).toBeLessThanOrEqual(4);
      }
  });
});
