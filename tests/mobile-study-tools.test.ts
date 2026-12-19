import { describe, expect, it, vi, beforeEach } from "vitest";
import type { Book } from "@/server/mobile/student";
import { studyTools } from "@/server/mobile/study-tools";
import { closeExpiredPapers } from "@/server/platform/notification-worker";

const test = vi.hoisted(() => ({
  attempts: vi.fn(),
  submit: vi.fn(),
  subscription: vi.fn(),
  report: vi.fn(),
  replay: vi.fn(),
  grade: vi.fn(),
  options: vi.fn(),
  tests: vi.fn(),
  build: vi.fn(),
}));
vi.mock("@/server/db", () => ({
  prisma: { examAttempt: { findMany: test.attempts } },
}));
vi.mock("@/server/logger", () => ({ logger: { warn: vi.fn() } }));
vi.mock("@/server/platform/candidate", () => ({}));
vi.mock("@/server/platform/paper-schedule", () => ({}));
vi.mock("@/server/platform/daily-exam", () => ({
  submitDailyExam: test.submit,
}));
vi.mock("@/server/mobile/notifications", () => ({}));
vi.mock("@/server/platform/pro", () => ({
  getProSubscription: test.subscription,
}));
vi.mock("@/server/platform/insights", () => ({}));
vi.mock("@/server/platform/reports", () => ({
  getWeeklyReport: test.report,
  reportRangeLabel: () => "This week",
}));
vi.mock("@/server/platform/replay", () => ({
  openReplay: test.replay,
  gradeReplay: test.grade,
}));
vi.mock("@/server/platform/custom-tests", () => ({
  getCustomTestOptions: test.options,
  listCustomTests: test.tests,
}));
vi.mock("@/server/actions/pro", () => ({ buildCustomTest: test.build }));
const book = { active: { target: { code: "TEST", examId: "test" } } } as Book;
beforeEach(() => vi.resetAllMocks());
describe("Student tools use website access rules", () => {
  it("prevents a stale exam selection from building a test", async () => {
    await expect(
      studyTools("me", book, "buildTest", { code: "OTHER" }),
    ).rejects.toThrow(/current exam/);
    expect(test.build).not.toHaveBeenCalled();
  });
  it("never sends the private paper snapshot to the test list", async () => {
    test.options.mockResolvedValue({ subjects: [] });
    test.tests.mockResolvedValue([
      {
        id: "daily",
        title: "Physics",
        questionIds: ["private"],
        status: "SCHEDULED",
        durationMinutes: 15,
        configSnapshot: { private: true },
        attempt: { status: "IN_PROGRESS" },
      },
    ]);
    const p = await studyTools("me", book, "practice", { code: "TEST" });
    expect(p).toMatchObject({
      tests: [{ id: "daily", count: 1, status: "IN_PROGRESS" }],
    });
    expect(JSON.stringify(p)).not.toContain("private");
  });
  it("checks report membership before fetching any marks", async () => {
    test.subscription.mockResolvedValue(null);
    await expect(
      studyTools("me", book, "weeklyReport", { code: "TEST" }),
    ).rejects.toThrow(/active/);
    expect(test.report).not.toHaveBeenCalled();
  });
  it.each([
    ["PRO_MONTHLY", true],
    ["STANDARD_MONTHLY", false],
  ])("uses the web report for %s", async (plan, apex) => {
    test.subscription.mockResolvedValue({ plan });
    test.report.mockResolvedValue({
      insight: "Keep going",
      papers: [{ private: true }],
    });
    const r = await studyTools("me", book, "weeklyReport", { code: "TEST" });
    expect(r).toMatchObject({ insight: "Keep going" });
    expect(r).not.toHaveProperty("papers");
    expect(test.report).toHaveBeenCalledWith("me", book.active!.target, apex);
  });
  it("uses the signed-in student for replay and rejects expired access", async () => {
    test.replay.mockResolvedValue(null);
    await expect(
      studyTools("me", book, "replay", { id: "p", userId: "different" }),
    ).rejects.toThrow(/72 hours/);
    expect(test.replay).toHaveBeenCalledWith("me", "p");
  });
  it("only forwards selected responses to the existing replay scorer", async () => {
    test.grade.mockResolvedValue({ marks: 3 });
    await studyTools("me", book, "gradeReplay", {
      id: "p",
      responses: [{ questionId: "q", selected: ["b"], isCorrect: true }],
    });
    expect(test.grade).toHaveBeenCalledWith("me", "p", [
      { questionId: "q", selected: ["b"] },
    ]);
  });
});
describe("Expiry when the player is closed", () => {
  it("leaves active reviews alone, grades saved drafts, and backs off after failure", async () => {
    test.attempts
      .mockResolvedValueOnce([
        { userId: "student", id: "a" },
        { userId: "student", id: "b" },
      ])
      .mockResolvedValueOnce([]);
    test.submit
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ attemptId: "b" });
    const now = Date.now();
    await closeExpiredPapers();
    const where = test.attempts.mock.calls[0][0].where;
    expect(where).toMatchObject({
      status: "IN_PROGRESS",
      reviewStartedAt: null,
      user: { status: "ACTIVE" },
    });
    expect(+where.deadline.lte).toBeLessThanOrEqual(now - 14000);
    expect(test.submit).toHaveBeenCalledWith("student", "b", []);
    await closeExpiredPapers();
    expect(test.attempts.mock.calls[1][0].where.id.notIn).toContain("a");
  });
});
