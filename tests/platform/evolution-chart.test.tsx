import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PerformanceChart } from "@/components/platform/ReportCharts";

describe("Performance evolution", () => {
  it("labels the bars, points and change in cumulative accuracy", () => {
    const report = renderToStaticMarkup(createElement(PerformanceChart, {
      daily: true,
      points: [
        { label: "Exam 1", correct: 7, volume: 10, accuracy: 70, papers: 1 },
        { label: "Exam 2", correct: 15, volume: 20, accuracy: 75, papers: 1 },
      ],
    }));
    expect(report).toContain("Exam 1");
    expect(report).toContain("20 answered");
    expect(report).toContain("75%");
    expect(report).toContain("rose 5 percentage points");
    expect(report).toContain("<th>Correct</th>");
  });

  it("keeps unanswered papers distinct from zero accuracy", () => {
    const report = renderToStaticMarkup(createElement(PerformanceChart, {
      daily: false,
      points: [
        { label: "2026-12-01", correct: 0, volume: 0, accuracy: null, papers: 1 },
        { label: "2026-12-02", correct: 0, volume: 6, accuracy: 0, papers: 1 },
      ],
    }));
    expect(report).toContain("0 answered");
    expect(report).toContain("0 of 6 attempted questions right");
    expect(report.match(/evo-point-label/g)).toHaveLength(1);
    expect(report).not.toContain("percentage points");
  });
});
