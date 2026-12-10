import { describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { defaultPlan, planWeek, sessionMinutes } from "@/shared/studio-plan";
import { studentPages, studentDestination } from "@/shared/student-navigation";
import { monthsAfter } from "@/shared/studio-policy";
import { nextKind, challengeItems } from "@/server/platform/studio-brain";
import { rewardEntry, rewardPolicy } from "@/server/platform/studio-rewards";
import { focusCandidates } from "@/server/platform/studio-training";
import { EVA, evaStates, activityState } from "@/components/eva/eva-companion";
import { AudioLibrary } from "@/components/platform/app/AudioLibrary";
vi.mock("@/server/db", () => ({ prisma: {} }));
describe("student studio", () => {
  it("shows upcoming audio collections without offering playback or credit purchases", () => {
    const html = renderToStaticMarkup(createElement(AudioLibrary));
    expect(html).toContain("Upcoming collections");
    expect(html).toContain("Study focus");
    expect(html).not.toMatch(/<(audio|form|button)\b/);
  });
  it("keeps all eight destinations and resolves earlier workspace links", () => {
    expect(studentPages.map((p) => p.label)).toEqual([
      "My World",
      "Dream Book",
      "Training Arena",
      "Brain Studio",
      "My Rank",
      "My Evolution",
      "AI Wallet",
      "Refer & Earn",
    ]);
    expect(studentDestination("/app/exam-boards/IBPS_PO")?.label).toBe(
      "Dream Book",
    );
    expect(studentDestination("/app/daily/paper/result")?.label).toBe(
      "Training Arena",
    );
  });
  it("uses the latest result per question, suggests fresh reviewed practice and retires corrected mistakes", () => {
    const row = (questionId: string, subjectId: string) => ({
      questionId,
      subjectId,
      subjectName: subjectId,
      marks: 1,
      negativeMarks: 0,
      topicId: null,
      topicTitle: null,
      difficulty: "EASY" as const,
      text: questionId,
    });
    const answer = (questionId: string, status: string, subjectId: string) => ({
      questionId,
      status,
      question: { subjectId },
    });
    const pool = [
      row("fixed", "law"),
      row("miss", "math"),
      row("fresh", "math"),
      row("skipped", "history"),
    ];
    const evidence = [
      answer("fixed", "CORRECT", "law"),
      answer("fixed", "INCORRECT", "law"),
      answer("miss", "INCORRECT", "math"),
      answer("skipped", "UNANSWERED", "history"),
      answer("removed", "INCORRECT", "math"),
    ];
    const { weakness, revision } = focusCandidates(evidence, pool);
    expect(revision.map((q) => q.questionId)).toEqual(["miss", "skipped"]);
    expect(weakness.map((q) => q.questionId)).toEqual(["fresh", "miss"]);
    expect(focusCandidates([], pool)).toEqual({ weakness: [], revision: [] });
  });
  it("keeps a feasible preview with study, practice and rest on the chosen days", () => {
    const plan = {
      ...defaultPlan(),
      days: [1, 3, 6],
      frequency: 2,
      subjects: ["History", "Law"],
    };
    const week = planWeek(plan);
    expect(
      week.filter((d) => d.activity === "Practice and review"),
    ).toHaveLength(2);
    expect(week.filter((d) => d.activity === "Rest")).toHaveLength(4);
    expect(week[1].subject).toBe("History");
    expect(sessionMinutes(plan, 12)).toBe(22);
  });
  it("rotates four activities and replays their exact prompt and answer from a saved seed", () => {
    let previous: string | undefined;
    for (let i = 0; i < 9; i++) {
      const kind = nextKind(previous);
      expect(kind).not.toBe(previous);
      previous = kind;
      const s = { kind, difficulty: 2, seed: 480 };
      expect(challengeItems(s)).toEqual(challengeItems({ ...s }));
      expect(challengeItems(s)).toHaveLength(3);
    }
  });
  it("uses one verified charge to calculate held, released, refunded, spent and expired rewards", () => {
    const first = new Date("2027-01-01Z"),
      policy = {
        ...rewardPolicy(),
        start: first,
        months: 12,
        percentage: 10,
        validDays: 90,
        refundDays: 14,
      };
    const entry = (day: string, refunded = 0, used = 0) =>
      rewardEntry(
        first,
        first,
        500,
        500000,
        refunded,
        used,
        new Date(day),
        policy,
      );
    expect(entry("2027-01-02")?.pending).toBe(50);
    expect(entry("2027-01-16", 0, 10)?.available).toBe(40);
    expect(entry("2027-01-16", 250000)?.available).toBe(25);
    expect(entry("2027-01-16", 500000, 10)).toMatchObject({
      debt: 10,
      available: 0,
      status: "Reversed",
    });
    expect(entry("2027-06-01")?.available).toBe(0);
    expect(
      monthsAfter(new Date("2028-01-31Z"), 1).toISOString().slice(0, 10),
    ).toBe("2028-02-29");
  });
  it.each(evaStates)(
    "renders the reference mascot in the %s state",
    (state) => {
      const html = renderToStaticMarkup(createElement(EVA, { state }));
      expect(html).toContain('data-state="' + state + '"');
      expect(html).toContain('class="eva-eyes"');
    },
  );
  it("matches the speaking state to the reveal then settles", () => {
    expect(activityState({ phase: "question" }, true)).toBe("speaking");
    expect(activityState({ phase: "question" }, false)).toBe("idle");
    expect(activityState({ phase: "preparing" }, false)).toBe("thinking");
  });
});
