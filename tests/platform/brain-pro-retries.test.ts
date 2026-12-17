import { beforeEach, describe, expect, it, vi } from "vitest";
import { purchaseRetry, finishRetry } from "@/server/platform/brain-retry";

const mock = vi.hoisted(() => ({
  membership: vi.fn(), first: vi.fn(), challenge: vi.fn(), latest: vi.fn(),
  create: vi.fn(), finish: vi.fn(), lock: vi.fn(), charge: vi.fn(),
}));
vi.mock("@/server/db", () => ({ prisma: {
  $transaction: (run: (tx: object) => unknown) => run({
    subscription: { findUnique: mock.membership },
    brainGameResult: { findUnique: mock.first },
    brainSession: { findUnique: mock.challenge },
    brainRetry: { findFirst: mock.latest, create: mock.create, updateMany: mock.finish },
  }),
} }));
vi.mock("@/server/platform/training-wallet", () => ({
  lockAccount: mock.lock, chargeActivity: mock.charge,
}));

describe("Brain Studio retries", () => {
  const board = { userId: "u1", game: "mosaic", day: "2026-12-16" };
  const pro = { plan: "PRO_MONTHLY", status: "ACTIVE", endsAt: new Date(Date.now() + 3_600_000) };

  beforeEach(() => {
    vi.resetAllMocks();
    mock.membership.mockResolvedValue(pro);
    mock.first.mockResolvedValue({ solvedAt: new Date() });
    mock.charge.mockResolvedValue({ monthly: 1 });
  });

  it.each([{ ...pro, plan: "STANDARD_MONTHLY" }, { ...pro, endsAt: new Date(0) }, null])(
    "requires current Pro access for collection retries", async membership => {
      mock.membership.mockResolvedValue(membership);
      await expect(purchaseRetry(board, 1)).rejects.toThrow("requires Pro");
      expect(await finishRetry(board, 1, [])).toBe(false);
      expect(mock.charge).not.toHaveBeenCalled();
      expect(mock.finish).not.toHaveBeenCalled();
    },
  );

  it("requires a completed game or challenge before a retry", async () => {
    mock.first.mockResolvedValue(null);
    mock.challenge.mockResolvedValue({ finishedAt: null });
    for (const game of ["focus", "challenge"]) {
      await expect(purchaseRetry({ ...board, game }, 1)).rejects.toThrow("first round");
    }
    expect(mock.charge).not.toHaveBeenCalled();
  });

  it("includes collection retries for active Pro even without a previous purchase", async () => {
    await purchaseRetry(board, 1);
    expect(mock.charge).not.toHaveBeenCalled();
    expect(mock.create).toHaveBeenCalledWith({data:{...board,attempt:1}});
  });

  it.each(["challenge", "focus"])("charges once for a confirmed retry of %s", async game => {
    mock.challenge.mockResolvedValue({ finishedAt: new Date() });
    const key = { ...board, game };
    await purchaseRetry(key, 1);
    mock.latest.mockResolvedValue({ attempt: 1, finishedAt: null });
    await purchaseRetry(key, 1);
    await purchaseRetry(key, 2);
    mock.latest.mockResolvedValue({ attempt: 1, finishedAt: new Date() });
    await purchaseRetry(key, 1);
    await expect(purchaseRetry(key, 3)).rejects.toThrow("Refresh");
    expect(mock.lock).toHaveBeenCalledWith(expect.anything(), "u1");
    expect(mock.charge).toHaveBeenCalledExactlyOnceWith(expect.anything(), "u1", "retry/2026-12-16/" + game + "/1", 1);
    expect(mock.create).toHaveBeenCalledExactlyOnceWith({ data: { ...key, attempt: 1 } });
    await purchaseRetry(key, 2);
    expect(mock.charge).toHaveBeenCalledTimes(2);
  });

  it("won’t create a retry when a debit fails", async () => {
    mock.charge.mockRejectedValue(new Error("Insufficient credits"));
    await expect(purchaseRetry({...board,game:"focus"}, 1)).rejects.toThrow("Insufficient credits");
    expect(mock.create).not.toHaveBeenCalled();
  });

  it("finishes only the open retry and leaves the original score alone", async () => {
    mock.finish.mockResolvedValueOnce({ count: 1 }).mockResolvedValue({ count: 0 });
    expect(await finishRetry(board, 1, ["A"])).toBe(true);
    expect(mock.finish).toHaveBeenCalledWith({
      where: { ...board, attempt: 1, finishedAt: null },
      data: { answerReview: ["A"], finishedAt: expect.any(Date) },
    });
    expect(await finishRetry(board, 1, ["B"])).toBe(false);
    expect(mock.charge).not.toHaveBeenCalled();
  });
});
