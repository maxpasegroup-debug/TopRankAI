import { describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { defaultPlan, planWeek, sessionMinutes } from "@/shared/studio-plan";
import { studentPages, studentDestination } from "@/shared/student-navigation";
import { monthsAfter } from "@/shared/studio-policy";
import { nextKind, challengeItems } from "@/server/platform/studio-brain";
import { rewardEntry } from "@/server/platform/studio-rewards";
import { focusQuestionIds } from "@/server/platform/studio-training";
import { EVA, evaStates, activityState } from "@/components/eva/eva-companion";
import { audioPassEnd } from "@/server/platform/audio-pass";
import { AudioLibrary } from "@/components/platform/app/AudioLibrary";
vi.mock("@/server/db", () => ({ prisma: {} }));
describe("student studio", () => {
  it("shows the illustrated empty library to a pass holder", () => {
    const html = renderToStaticMarkup(createElement(AudioLibrary, { tracks: [] }));
    expect(html).toContain("No recordings yet");
    expect(html).toContain("Your pass is active");
    expect(html).not.toContain("<audio");
  });
  it("plays published recordings through the pass-protected route", () => {
    const tracks = [{ id: "focus-one", title: "Focus", topic: "Attention", language: "English", thumbnailUrl: null }];
    const html = renderToStaticMarkup(createElement(AudioLibrary, { tracks }));
    expect(html).toContain('src="/api/brain/audio/focus-one"');
  });
  it("gives a month of access across a shorter renewal month", () => {
    expect(audioPassEnd(new Date("2027-01-31T08:00:00Z")).toISOString()).toBe("2027-02-28T08:00:00.000Z");
  });
  it("keeps all workspace destinations and resolves earlier workspace links", () => {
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
    expect(studentDestination("/app/notes")?.label).toBe("Training Arena");
    expect(studentDestination("/app/achievements")?.label).toBe("My Evolution");
    expect(studentDestination("/app/exam-boards/IBPS_PO")?.label).toBe(
      "Dream Book",
    );
    expect(studentDestination("/app/daily/paper/result")?.label).toBe(
      "Training Arena",
    );
  });
  it("repeats exactly the incorrect questions and moves every question in a full revision", () => {
    const ids = ["a","b","c","d"], wrong = new Set(["b","d"]);
    expect(focusQuestionIds("weakness", ids, wrong)).toEqual(["b","d"]);
    expect(focusQuestionIds("weakness", ids, new Set())).toEqual([]);
    const shuffled = focusQuestionIds("revision", ids, wrong);
    expect([...shuffled].sort()).toEqual(ids);
    expect(shuffled.every((id,i)=>id!==ids[i])).toBe(true);
    expect(focusQuestionIds("revision", ["only"], new Set())).toEqual(["only"]);
  });
  it("schedules a daily exam all seven days, including for legacy part-week plans", () => {
    const plan = {
      ...defaultPlan(),
      days: [1, 3, 6],
      frequency: 2,
      subjects: ["History", "Law"],
    };
    const week = planWeek(plan);
    expect(week).toHaveLength(7);
    expect(week.every(day => day.activity === "Daily exam and review")).toBe(true);
    expect(week[1].subject).toBe("Law");
    expect(week[6].subject).toBe("History");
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
  it("releases a confirmed subscription bonus for its cycle and accounts for use and refunds", () => {
    const end = new Date("2027-02-01Z");
    const entry = (day:string, refunded=0, used=0) => rewardEntry(50,end,500000,refunded,used,new Date(day));
    expect(entry("2027-01-02").available).toBe(50);
    expect(entry("2027-01-16",0,10).available).toBe(40);
    expect(entry("2027-01-16",250000).available).toBe(25);
    expect(entry("2027-01-16",500000,10)).toMatchObject({debt:10,available:0,status:"Reversed"});
    expect(entry("2027-02-01").available).toBe(0);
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
