import { afterEach, expect, it, vi } from "vitest";
import { studioRank } from "@/server/platform/studio-rank";
import { rewardsWallet } from "@/server/platform/studio-rewards";

const db = vi.hoisted(() => ({
  mockAttempt: { findMany: vi.fn() },
  billingCharge: { findMany: vi.fn() },
  rewardUse: { findMany: vi.fn() },
}));
vi.mock("@/server/db", () => ({ prisma: db }));
afterEach(() => vi.unstubAllEnvs());

it("ranks only answered first attempts on the identical released paper and shares tied positions", async () => {
  const from = new Date("2026-11-01Z");
  const entry = (userId: string, score: number, version = 1, answered = 3) => ({
    userId,
    mockExamId: "exam-paper",
    finalizedAt: from,
    snapshot: {
      title: "Kerala PSC challenge",
      version,
      revealPolicy: "AFTER_SUBMISSION",
    },
    result: { score, answered },
  });
  db.mockAttempt.findMany.mockResolvedValue([
    entry("self", 0, 1, 0),
    entry("self", 6),
    entry("self", 10),
    entry("peer", 9),
    entry("tied", 6),
    entry("other-version", 10, 2),
  ]);
  expect(await studioRank("self", "psc", from)).toEqual([
    {
      title: "Kerala PSC challenge",
      date: from,
      score: 6,
      participants: 3,
      rank: 2,
    },
  ]);
  expect(db.mockAttempt.findMany.mock.calls[0][0].where).toEqual({
    mockExam: { examId: "psc" },
    status: "SUBMITTED",
    finalizedAt: { gte: from },
  });
});

it("recalculates one referral award per verified charge across repeated reads, redemptions and refunds", async () => {
  vi.stubEnv("STUDIO_REWARDS_ENABLED", "true");
  vi.stubEnv("STUDIO_REWARDS_START_AT", "2020-01-01");
  const paidAt = new Date("2020-02-01Z"),
    now = new Date("2020-02-20Z");
  const charge = {
    id: "same-provider-payment",
    paidAt,
    amountPaise: 120000,
    refundedPaise: 0,
    checkout: { userId: "friend", credits: 100 },
  };
  db.billingCharge.findMany.mockResolvedValue([charge]);
  db.rewardUse.findMany.mockResolvedValue([{ chargeId: charge.id, amount: 2 }]);
  const first = await rewardsWallet("inviter", undefined, now);
  expect(first.available).toBe(8);
  expect(await rewardsWallet("inviter", undefined, now)).toEqual(first);
  db.billingCharge.findMany.mockResolvedValue([
    { ...charge, refundedPaise: 60000 },
  ]);
  expect((await rewardsWallet("inviter", undefined, now)).available).toBe(3);
  db.billingCharge.findMany.mockResolvedValue([
    { ...charge, refundedPaise: 120000 },
  ]);
  const reversal = await rewardsWallet("inviter", undefined, now);
  expect(reversal.available).toBe(0);
  expect(reversal.rows[0]).toMatchObject({ status: "Reversed", debt: 2 });
});
