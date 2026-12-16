import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { buyTrainingDemo } from "@/server/actions/training-wallet";
import {
  balance,
  refundCredit,
  reserveCredit,
} from "@/server/platform/training-wallet";
import { packQuote } from "@/shared/training-wallet";

const m = vi.hoisted(() => ({
  tx: {
    $queryRaw: vi.fn(),
    rewardUse: { findMany: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
    billingCharge: {findMany:vi.fn()},
    subscription: { findUnique: vi.fn(), upsert: vi.fn(), update: vi.fn() },
    mockPayment: { findUnique: vi.fn(), create: vi.fn() },
  },
  transaction: vi.fn(),
}));
vi.mock("@/server/db", () => ({ prisma: { $transaction: m.transaction } }));
vi.mock("@/server/auth/session", () => ({
  requireAuth: async () => ({ id: "owner", role: "CANDIDATE" }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const id = "f1234567-1234-4234-8234-123456789012";
const plan = {
  plan: "STANDARD_MONTHLY",
  status: "ACTIVE",
  endsAt: new Date("2099-01-01"),
  features: { monthlyCredits: 2, extraCredits: 10 },
};
const order = { kind: "pack", id, counts: [1, 2, 1] };
afterEach(() => vi.unstubAllEnvs());
beforeEach(() => {
  vi.resetAllMocks();
  m.transaction.mockImplementation(async (fn) => fn(m.tx));
  m.tx.subscription.findUnique.mockResolvedValue(plan);
});
it("prices a custom top-up from published pack quantities on the server", async () => {
  expect(packQuote(order.counts)).toEqual({ credits: 1000, rupees: 10600 });
  expect((await buyTrainingDemo({ ...order, rupees: 1 })).ok).toBe(true);
  expect(m.tx.mockPayment.create).toHaveBeenCalledWith({
    data: expect.objectContaining({
      amountPaise: 1060000,
      method: "DEMO",
      userId: "owner",
    }),
  });
  expect(m.tx.subscription.upsert).toHaveBeenCalledWith(
    expect.objectContaining({
      update: { features: { monthlyCredits: 2, extraCredits: 1010 } },
    }),
  );
});
it("applies a new plan's allowance and keeps top-ups", async () => {
  expect(
    (await buyTrainingDemo({ kind: "plan", id, plan: "PRO_MONTHLY" })).ok,
  ).toBe(true);
  expect(m.tx.subscription.upsert).toHaveBeenCalledWith(
    expect.objectContaining({
      update: expect.objectContaining({
        plan: "PRO_MONTHLY",
        features: expect.objectContaining({ monthlyCredits: 750, extraCredits: 10 }),
      }),
    }),
  );
});
it("accepts a repeat confirmation exactly once and rejects a receipt owned by another user", async () => {
  const receipt = {
    plan: "TOPUP_1000",
    userId: "owner",
    amountPaise: 1060000,
    status: "SUCCESS",
    method: "DEMO",
  };
  m.tx.mockPayment.findUnique.mockResolvedValue(receipt);
  expect((await buyTrainingDemo(order)).ok).toBe(true);
  m.tx.mockPayment.findUnique.mockResolvedValue({
    ...receipt,
    userId: "other",
  });
  expect((await buyTrainingDemo(order)).ok).toBe(false);
  expect(m.tx.subscription.upsert).not.toHaveBeenCalled();
});
it("rejects empty and invalid quantities", async () => {
  for (const counts of [[0, 0, 0], [-1, 0, 0], [100, 0, 0], [0.5, 0, 0], [1]])
    expect((await buyTrainingDemo({ ...order, counts })).ok).toBe(false);
  expect(m.transaction).not.toHaveBeenCalled();
});
it("expires monthly credits without removing top-ups", () => {
  expect(balance({ ...plan, endsAt: new Date(0) })).toEqual({
    monthly: 0,
    extra: 10,
    current: false,
  });
});
it("uses monthly credits first and refunds failed generations to their original bucket", async () => {
  const debit = await reserveCredit("owner");
  expect(m.tx.subscription.update).toHaveBeenCalledWith({
    where: { userId: "owner" },
    data: { features: { monthlyCredits: 1, extraCredits: 10 } },
  });
  m.tx.subscription.findUnique.mockResolvedValue({
    ...plan,
    features: { monthlyCredits: 1, extraCredits: 10 },
  });
  await refundCredit("owner", debit);
  expect(m.tx.subscription.update).toHaveBeenLastCalledWith({
    where: { userId: "owner" },
    data: { features: plan.features },
  });
});
it("spends an extra credit when the monthly balance is empty", async () => {
  m.tx.subscription.findUnique.mockResolvedValue({
    ...plan,
    features: { monthlyCredits: 0, extraCredits: 10 },
  });
  expect((await reserveCredit("owner"))?.bucket).toBe("extraCredits");
  expect(m.tx.subscription.update).toHaveBeenCalledWith({
    where: { userId: "owner" },
    data: { features: { monthlyCredits: 0, extraCredits: 9 } },
  });
});

it("uses a released referral credit before a top-up and restores it if generation fails", async () => {
  vi.stubEnv("STUDIO_REWARDS_ENABLED","true");
  vi.stubEnv("STUDIO_REWARDS_START_AT","2020-01-01Z");
  m.tx.subscription.findUnique.mockResolvedValue({...plan,features:{monthlyCredits:0,extraCredits:10}});
  m.tx.billingCharge.findMany.mockResolvedValue([{id:"friend-payment",paidAt:new Date(),cycleEnd:new Date(Date.now()+86400000),
    amountPaise:164900,refundedPaise:0,checkout:{userId:"friend"}}]);
  m.tx.rewardUse.findMany.mockResolvedValue([]);
  m.tx.rewardUse.create.mockResolvedValue({id:"reservation"});
  const debit = await reserveCredit("owner");
  expect(debit).toEqual({bucket:"earnedCredits",useId:"reservation"});
  expect(m.tx.rewardUse.create).toHaveBeenCalledWith({data:expect.objectContaining({userId:"owner",chargeId:"friend-payment",amount:1})});
  await refundCredit("owner",debit);
  expect(m.tx.rewardUse.deleteMany).toHaveBeenCalledWith({where:{id:"reservation",userId:"owner"}});
  expect(m.tx.subscription.update).not.toHaveBeenCalled();
});
