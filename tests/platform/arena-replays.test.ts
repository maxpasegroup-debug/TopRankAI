import { describe, it, expect, vi, beforeEach } from "vitest";

const db = vi.hoisted(() => ({
  examAttempt: { findFirst: vi.fn(), findMany: vi.fn() },
  examPaperSnapshot: { findUnique: vi.fn() },
}));
const paid = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/server/db", () => ({ prisma: db }));
vi.mock("@/server/platform/pro", () => ({ getProSubscription: paid }));
vi.mock("@/server/platform/candidate", () => ({ computeStreak: async () => 7 }));
vi.mock("@/server/platform/notifications", () => ({ notify: vi.fn() }));
vi.mock("@/server/ai/tasks", () => ({}));

import { subsetCredit } from "@/server/platform/daily-exam";
import { openReplay, gradeReplay, REDO_WINDOW_MS } from "@/server/platform/replay";
import { getReadiness } from "@/server/platform/insights";

describe("free practice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    paid.mockResolvedValue({ plan: "PRO_MONTHLY" });
  });

  it("awards JEE partial credit only for strict subsets of correct answers",()=>{
    const answers = ["a","b","c","d"].map(id=>({id,isCorrect:id!=="d"}));
    expect(subsetCredit(answers,["a","b"])).toBe(2);
    expect(subsetCredit(answers,["b","b"])).toBe(1);
    expect(subsetCredit(answers,["b","d"])).toBe(0);
    expect(subsetCredit(answers,["a","b","c"])).toBe(0);
    expect(subsetCredit(answers,[])).toBe(0);
  });

  it("only permits existing submitted papers belonging to this learner", async () => {
    db.examAttempt.findFirst.mockResolvedValue(null);
    expect(await openReplay("u", "missing")).toBeNull();
    expect(await gradeReplay("u", "missing", [])).toBeNull();
    expect(db.examPaperSnapshot.findUnique).not.toHaveBeenCalled();
  });

  it("replays the original order and marks, then refuses to score at expiry", async () => {
    const original = {
      submittedAt: new Date(), examId: "psc", dailyExam: { id: "p", durationMinutes: 30,
        questionIds: ["n","m","blank"], configSnapshot: {
          paper: ["n","m","blank"].map(questionId => ({ questionId, marks: 2, negativeMarks: 0.5 })),
        } },
    };
    db.examAttempt.findFirst.mockResolvedValue(original);
    const shared = { subject: { name: "Maths" }, text: "Question", difficulty: "EASY", type: "MULTIPLE_CHOICE",
      options: [{ id: "x", code: "A", text: "One", isCorrect: true }, { id: "y", code: "B", text: "Two", isCorrect: true }] };
    db.examPaperSnapshot.findUnique.mockResolvedValue({ questions: [
      { id: "m", ...shared }, { id: "blank", ...shared }, { id: "n", ...shared, type: "NUMERICAL", options: [], numericalAnswer: "8.0" },
    ] });
    const data = await openReplay("u", "p");
    expect(data?.paper.map(q => q.id)).toEqual(["n", "m", "blank"]);
    expect(data?.totalMarks).toBe(6);
    expect(JSON.stringify(data)).not.toMatch(/numericalAnswer|isCorrect/);
    expect(db.examAttempt.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: "u", dailyExamId: "p", status: "SUBMITTED", submittedAt: { gt: expect.any(Date) } },
    }));
    const result = await gradeReplay("u", "p", [{ questionId: "n", selected: ["8"] }, { questionId: "m", selected: ["x"] }]);
    expect(result?.marks).toBe(1.5);
    expect(result?.review.map(r => r.status)).toEqual(["INCORRECT", "UNANSWERED", "CORRECT"]);
    expect(REDO_WINDOW_MS).toBe(72 * 3600000);
    original.submittedAt = new Date(Date.now() - REDO_WINDOW_MS);
    expect(await gradeReplay("u", "p", [])).toBeNull();
    paid.mockResolvedValue(null);
    expect(await openReplay("u", "p")).toBeNull();
  });
});


it("calculates preparation from four earned components with no syllabus assumption", async () => {
  db.examAttempt.findMany.mockResolvedValue([{ submittedAt: new Date(), correctCount: 100, incorrectCount: 100, unansweredCount: 30 }]);
  const result = await getReadiness("u", { examId: "psc" } as Parameters<typeof getReadiness>[1]);
  expect(result.components.map(c => c.value)).toEqual([2,28,15,5]);
  expect(result.score).toBe(50);
});
