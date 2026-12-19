import { describe, expect, it, vi, beforeEach } from "vitest";
import { studentSupport } from "@/server/mobile/support";
import { supportLifetime } from "@/shared/learner-feedback";
vi.mock("@/server/db", () => ({ prisma: {} }));

const h = vi.hoisted(() => ({
  page: vi.fn(),
  history: vi.fn(),
  submit: vi.fn(),
}));
vi.mock("@/server/platform/feedback-history", () => ({
  conversationPage: h.page,
  feedbackHistory: h.history,
}));
vi.mock("@/server/platform/submit-feedback", () => ({
  submitStudentFeedback: h.submit,
}));
const user = {
  id: "u1",
  name: "Student",
  email: "test@example.test",
  role: "STUDENT",
} as const;
const requestKey = "900bdce4-084b-4896-901e-774e9b0cbd10";
beforeEach(() => vi.resetAllMocks());

describe("Mobile student support", () => {
  it("restricts history to this student and the web support lifetime", async () => {
    const start = Date.now();
    h.page.mockResolvedValue({ messages: [], hasOlder: false });
    await studentSupport(user, "supportHistory", {
      before: "reply:test",
      userId: "other",
    });
    expect(h.page).toHaveBeenCalledWith(
      { userId: user.id, category: "EVA_SUPPORT" },
      30,
      "reply:test",
      expect.any(Date),
    );
    const cutoff = h.page.mock.calls[0][3].getTime();
    expect(cutoff).toBeGreaterThanOrEqual(start - supportLifetime);
    expect(cutoff).toBeLessThanOrEqual(Date.now() - supportLifetime);
  });
  it("keeps the feedback inbox separate", async () => {
    await studentSupport(user, "supportHistory", {
      feedback: true,
      before: "m",
      userId: "other",
    });
    expect(h.history).toHaveBeenCalledWith(user.id, "m");
    expect(h.page).not.toHaveBeenCalled();
  });
  it.each(["SUGGESTION", "BUG_REPORT", "FEEDBACK", "EVA_SUPPORT"])(
    "submits %s using the authenticated service and preserves the retry key",
    async (category) => {
      h.submit.mockResolvedValue(Response.json({ entry: { id: "id" } }));
      const result = await studentSupport(user, "sendSupport", {
        requestKey,
        message: "  Hello  ",
        category,
        userId: "other",
        images: ["ignore"],
      });
      expect(result).toEqual({ id: "id" });
      const [owner, form, support] = h.submit.mock.calls[0];
      expect(owner).toBe(user);
      expect(Object.fromEntries(form)).toEqual({
        requestKey,
        category,
        message: "Hello",
      });
      expect(support).toBe(category === "EVA_SUPPORT");
    },
  );
  it("rejects invalid or empty feedback before processing", async () => {
    await expect(
      studentSupport(user, "sendSupport", {
        requestKey,
        message: " ",
        category: "EVA_SUPPORT",
      }),
    ).rejects.toThrow();
    await expect(
      studentSupport(user, "sendSupport", {
        requestKey,
        message: "Test",
        category: "other",
      }),
    ).rejects.toThrow();
    expect(h.submit).not.toHaveBeenCalled();
  });
});
