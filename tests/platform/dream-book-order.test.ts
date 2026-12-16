import { expect, it, vi } from "vitest";
import { getDreamBook } from "@/server/platform/studio-dreams";

const stored = vi.hoisted(() => vi.fn());
vi.mock("@/server/db", () => ({
  prisma: {
    user: { findUnique: async () => null },
    studentProfile: { findUnique: async () => ({
      examGoalCodes: ["NEET_UG", "CUET"],
      focusDreamCode: "NDA",
    }) },
    studyDream: { findMany: stored },
  },
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/server/platform/candidate", () => ({
  getCandidateExams: async () => [{ code: "GATE", examId: "GATE" }],
}));
vi.mock("@/server/platform/public", () => ({
  getRegistrationOptions: async () => [{
    slug: "exams",
    name: "Exams",
    exams: ["NDA", "CUET", "GATE", "NEET", "CAT"].map(code => ({ id: code, name: code, code })),
  }],
}));

it("appends a new dream even if it comes first in the catalogue and is selected as current", async () => {
  stored.mockResolvedValue([{ code: "CAT" }, { code: "NEET" }, { code: "NDA" }]);
  const book = await getDreamBook("learner");
  expect(stored).toHaveBeenCalledWith({
    where: { userId: "learner" },
    orderBy: [{ createdAt: "asc" }, { code: "asc" }],
  });
  expect(book.dreams.map(dream => dream.code)).toEqual(["NEET", "CUET", "GATE", "CAT", "NDA"]);
  expect(book.active?.code).toBe("NDA");
});
