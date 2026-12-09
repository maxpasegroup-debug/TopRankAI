import { describe, expect, it, vi } from "vitest";
import { requireStudyAccess } from "@/server/platform/study-access";
import { hasPro } from "@/server/platform/pro";

vi.mock("@/server/platform/pro", () => ({ hasPro: vi.fn() }));
vi.mock("@/server/auth/session", () => ({ requireAuth: vi.fn() }));

describe("learner study access", () => {
  it("returns the subscription prompt status for an unpaid account", async () => {
    vi.mocked(hasPro).mockResolvedValue(false);
    await expect(requireStudyAccess("learner")).rejects.toMatchObject({ status: 402, code: "SUBSCRIPTION_REQUIRED" });
  });
  it("admits an account with a current paid subscription", async () => {
    vi.mocked(hasPro).mockResolvedValue(true);
    await expect(requireStudyAccess("learner")).resolves.toBeUndefined();
  });
});
