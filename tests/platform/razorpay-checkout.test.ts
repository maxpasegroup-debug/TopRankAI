import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  openRazorpayCheckout,
  verifyWalletCheckout,
} from "@/server/actions/razorpay";
import { walletAgreementVersion as agreement } from "@/shared/wallet-purchase";
import { createHmac } from "node:crypto";

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  create: vi.fn(),
  findUnique: vi.fn(),
  other: vi.fn(),
  owned: vi.fn(),
  update: vi.fn(),
  audit: vi.fn(),
  updateMany: vi.fn(),
  subscription: vi.fn(),
  transaction: vi.fn(),
  fetch: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/server/auth/session", () => ({ requireAuth: mocks.user }));
vi.mock("@/server/db", () => ({
  prisma: {
    $transaction: mocks.transaction,
    billingCheckout: { update: mocks.update, updateMany: mocks.updateMany, findFirst: mocks.owned },
  },
}));

const id = "26421c4d-9106-4cfa-ae2b-52e95699e138";
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("APP_URL", "https://example.test");
  vi.stubEnv("RAZORPAY_CHECKOUT_ENABLED", "true");
  vi.stubEnv("RAZORPAY_KEY_ID", "rzp_live_fixture");
  vi.stubEnv("RAZORPAY_KEY_SECRET", "fixture");
  vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "fixture");
  vi.stubEnv("RAZORPAY_STANDARD_PLAN_ID", "plan_fixture");
  vi.stubGlobal("fetch", mocks.fetch);
  mocks.user.mockResolvedValue({ id: "learner", role: "CANDIDATE" });
  mocks.updateMany.mockResolvedValue({ count: 1 });
  mocks.transaction.mockImplementation((work) =>
    work({
      $queryRaw: vi.fn(),
      subscription:{findUnique:mocks.subscription},
      billingCheckout: {
        create: mocks.create,
        findUnique: mocks.findUnique,
        findFirst: mocks.other,
      },
      auditEvent: { create: mocks.audit },
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("embedded checkout", () => {
  it("requires the current agreement before reserving or contacting Razorpay", async () => {
    for (const consent of [undefined, "outdated", "2026-12-09.1"]) {
      expect(
        await openRazorpayCheckout({
          id,
          kind: "plan",
          plan: "STANDARD_MONTHLY",
          agreement: consent,
        }),
      ).toMatchObject({ ok: false, message: expect.stringMatching(/accept/i) });
    }
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it.each([null, { plan: "FREE", status: "ACTIVE", endsAt: new Date("2099-01-01") },
    { plan: "STANDARD_MONTHLY", status: "EXPIRED", endsAt: new Date("2099-01-01") },
    { plan: "PRO_MONTHLY", status: "ACTIVE", endsAt: new Date(0) },
  ])("blocks a top-up without a current plan (%o)", async sub => {
    mocks.subscription.mockResolvedValue(sub);
    expect(await openRazorpayCheckout({ id, kind: "pack", counts: [1, 0, 0], agreement }))
      .toMatchObject({ ok: false, message: expect.stringContaining("Activate Standard or Pro") });
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it.each(["STANDARD_MONTHLY", "PRO_MONTHLY"])("prices combined packs for %s and reuses the same checkout on retry", async plan => {
    mocks.subscription.mockResolvedValue({ plan, status: "ACTIVE", endsAt: new Date("2099-01-01"), features: {} });
    mocks.fetch.mockResolvedValueOnce(Response.json({ id: "order_fixture" }));
    const input = { id, kind: "pack", counts: [1, 1, 0], amount: 1, agreement };
    const expected = {
      ok: true,
      session: {
        keyId: "rzp_live_fixture",
        checkoutId: id,
        providerId: "order_fixture",
        amountPaise: 340000,
        kind: "pack",
        description: "300 training credits",
      },
    };
    expect(await openRazorpayCheckout(input)).toEqual(expected);
    expect(mocks.fetch.mock.calls[0][0]).toBe(
      "https://api.razorpay.com/v1/orders",
    );
    expect(mocks.audit.mock.calls[0][0].data).toMatchObject({
      actorId: "learner",
      entityId: id,
      action: "PAYMENT_TERMS_ACCEPTED",
    });
    expect(JSON.parse(mocks.audit.mock.calls[0][0].data.detail)).toMatchObject({
      version: agreement,
      amountPaise: 340000,
      billingCycles: 1,
    });
    const body = JSON.parse(mocks.fetch.mock.calls[0][1].body);
    expect(body).toMatchObject({
      amount: 340000,
      currency: "INR",
      receipt: id,
    });
    const row = mocks.create.mock.calls[0][0].data;
    expect(row.credits).toBe(300);
    mocks.findUnique.mockResolvedValue({
      ...row,
      state: "created",
      providerId: "order_fixture",
    });
    expect(await openRazorpayCheckout(input)).toEqual(expected);
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
  });

  it("blocks a repeat live purchase of an active plan before creating an order",async()=>{
    mocks.subscription.mockResolvedValue({plan:"STANDARD_MONTHLY",status:"ACTIVE",endsAt:new Date(Date.now()+86400000),features:{}});
    mocks.fetch.mockResolvedValueOnce(Response.json({period:"monthly",interval:1,item:{amount:164900,currency:"INR"}}));
    const result=await openRazorpayCheckout({id,kind:"plan",plan:"STANDARD_MONTHLY",agreement});
    expect(result.ok).toBe(false);expect(mocks.create).not.toHaveBeenCalled();
  });
  it("compares the published provider price before creating a monthly mandate", async () => {
    mocks.fetch.mockResolvedValueOnce(
      Response.json({
        period: "monthly",
        interval: 1,
        item: { amount: 164800, currency: "INR" },
      }),
    );
    expect(
      (
        await openRazorpayCheckout({
          id,
          kind: "plan",
          plan: "STANDARD_MONTHLY",
          agreement,
        })
      ).ok,
    ).toBe(false);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("creates the matching mandate without collecting money in the app", async () => {
    mocks.fetch.mockResolvedValueOnce(
      Response.json({
        period: "monthly",
        interval: 1,
        item: { amount: 164900, currency: "INR" },
      }),
    );
    mocks.fetch.mockResolvedValueOnce(
      Response.json({
        id: "sub_fixture",
        short_url: "https://rzp.io/i/monthly",
      }),
    );
    expect(
      (
        await openRazorpayCheckout({
          id,
          kind: "plan",
          plan: "STANDARD_MONTHLY",
          agreement,
        })
      ).ok,
    ).toBe(true);
    expect(JSON.parse(mocks.fetch.mock.calls[1][1].body)).toMatchObject({
      plan_id: "plan_fixture",
      total_count: 12,
      quantity: 1,
      notes: { toprank_checkout: id },
    });
    expect(mocks.create.mock.calls[0][0].data).toMatchObject({
      amountPaise: 164900,
      credits: 100,
    });
  });

  const standard = { id, kind: "plan", plan: "STANDARD_MONTHLY", agreement };
  it("releases an unissued reservation after the gateway rejects creation", async () => {
    matchPrice();
    mocks.fetch.mockResolvedValueOnce(Response.json({}, { status: 400 }));
    expect(await openRazorpayCheckout(standard)).toMatchObject({ ok: false });
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id, userId: "learner", state: "creating", providerId: null },
      data: { state: "failed" },
    });
  });
  const oldId = "fd86812e-85cb-481d-ab2a-e84f181280a9";
  function matchPrice() {
    mocks.fetch.mockResolvedValueOnce(
      Response.json({
        period: "monthly",
        interval: 1,
        item: { amount: 164900, currency: "INR" },
      }),
    );
  }
  function switching() {
    vi.stubEnv("RAZORPAY_STANDARD_100_ANNUAL_PLAN_ID", "plan_annual");
    const endsAt = new Date(Date.now() + 86400_000);
    mocks.subscription.mockResolvedValue({ plan: standard.plan, status: "ACTIVE", endsAt, features: {} });
    mocks.fetch.mockResolvedValueOnce(Response.json({ period: "yearly", interval: 1, item: { amount: 1649000, currency: "INR" } }));
    return { ...standard, switchAt: endsAt.toISOString(), months: 12, replaceRenewalId: oldId };
  }
  it("starts a reviewed annual renewal after paid access ends and waits for the old mandate to close", async () => {
    const request = switching();
    const prior = { id: oldId, state: "active", providerId: "sub_prior" };
    mocks.other.mockResolvedValueOnce(prior).mockResolvedValueOnce(null);
    mocks.owned.mockResolvedValueOnce(prior);
    const start = Math.ceil(Date.parse(request.switchAt) / 1000);
    mocks.fetch.mockResolvedValueOnce(Response.json({ id: "sub_next", start_at: start }));
    mocks.fetch.mockResolvedValueOnce(Response.json({ status: "cancelled" }));
    expect(await openRazorpayCheckout(request)).toMatchObject({ ok: true, session: { providerId: "sub_next" } });
    expect(mocks.other.mock.calls[0][0].where).toMatchObject({ userId: "learner", state: "active", id: oldId, billingMonths: 1 });
    expect(mocks.other.mock.calls[1][0].where.id).toEqual({ not: oldId });
    expect(JSON.parse(mocks.fetch.mock.calls[1][1].body)).toMatchObject({ start_at: start, plan_id: "plan_annual", total_count: 2 });
    expect(mocks.fetch.mock.calls[2][0]).toMatch(/sub_prior\/cancel$/);
    expect(mocks.create.mock.calls[0][0].data).toMatchObject({ switchAt: new Date(request.switchAt), billingMonths: 12 });
  });
  it.each([1, 12])("changes only the Standard allowance at the next renewal (%i months)", async months => {
    const endsAt = new Date(Date.now() + 86400_000);
    const start = Math.ceil(+endsAt / 1000);
    const features = { monthlyAllowance: 100, monthlyCredits: 2, annualAnchor: months === 12 ? new Date().toISOString() : null };
    mocks.subscription.mockResolvedValue({ plan: standard.plan, status: "ACTIVE", endsAt, features });
    vi.stubEnv("RAZORPAY_STANDARD_275_" + (months === 12 ? "ANNUAL" : "MONTHLY") + "_PLAN_ID", "plan_next");
    const amount = months === 12 ? 4399000 : 439900;
    mocks.fetch.mockResolvedValueOnce(Response.json({ period: months === 12 ? "yearly" : "monthly", interval: 1, item: { amount, currency: "INR" } }));
    mocks.fetch.mockResolvedValueOnce(Response.json({ id: "sub_next", start_at: start }));
    const request = { ...standard, switchAt: endsAt.toISOString(), credits: 275, months };
    expect(await openRazorpayCheckout(request)).toMatchObject({ ok: true, session: { amountPaise: amount } });
    expect(JSON.parse(mocks.fetch.mock.calls[1][1].body)).toMatchObject({ start_at: start, plan_id: "plan_next" });
    expect(mocks.create.mock.calls[0][0].data).toMatchObject({ switchAt: endsAt, credits: 275, billingMonths: months });
  });
  it("does not replace an identical bundle even if the remaining credits differ", async () => {
    const endsAt = new Date(Date.now() + 86400_000);
    mocks.subscription.mockResolvedValue({ plan: standard.plan, status: "ACTIVE", endsAt, features: {monthlyCredits: 1, monthlyAllowance: 100} });
    matchPrice();
    expect(await openRazorpayCheckout({ ...standard, switchAt: endsAt.toISOString() })).toMatchObject({ ok: false });
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("keeps the current renewal if the gateway did not confirm a future start", async () => {
    const request = switching();
    mocks.other.mockResolvedValueOnce({ id: oldId }).mockResolvedValueOnce(null);
    mocks.fetch.mockResolvedValueOnce(Response.json({ id: "sub_now" }));
    expect(await openRazorpayCheckout(request)).toMatchObject({ ok: false });
    expect(mocks.owned).not.toHaveBeenCalled();
    expect(mocks.fetch).toHaveBeenCalledTimes(2);
  });
  it("refuses a forged switch date or unrelated renewal", async () => {
    const request = switching();
    expect(await openRazorpayCheckout({ ...request, switchAt: new Date(Date.now() + 120000).toISOString() })).toMatchObject({ ok: false });
    expect(await openRazorpayCheckout(switching())).toMatchObject({ ok: false });
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.owned).not.toHaveBeenCalled();
  });
  it("also allows switching back to monthly after a paid annual period with no renewal", async () => {
    const endsAt = new Date(Date.now() + 86400_000);
    mocks.subscription.mockResolvedValue({ plan: standard.plan, status: "ACTIVE", endsAt, features: { annualAnchor: new Date().toISOString() } });
    matchPrice();
    mocks.fetch.mockResolvedValueOnce(Response.json({ id: "sub_next", start_at: Math.ceil(+endsAt / 1000) }));
    expect(await openRazorpayCheckout({ ...standard, switchAt: endsAt.toISOString() })).toMatchObject({ ok: true });
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("lets the learner resume an unfinished checkout only for its matching plan", async () => {
    const item = {
      id: oldId,
      product: "STANDARD_MONTHLY", planId:"plan_fixture", credits:100, amountPaise:164900,
      providerId: "sub_example",
      state: "created",
      expiresAt: new Date(Date.now() + 60000),
    };
    mocks.other.mockResolvedValue(item);
    matchPrice();
    expect(await openRazorpayCheckout(standard)).toMatchObject({
      ok: true,
      session: { checkoutId: oldId, providerId: "sub_example" },
    });
    for (const change of [
      { product: "PRO_MONTHLY" }, {credits:275}, {amountPaise:1649000}, {planId:"plan_old"},
      { state: "authenticated" },
      { state: "active" },
    ]) {
      mocks.other.mockResolvedValue({ ...item, ...change });
      matchPrice();
      expect(await openRazorpayCheckout(standard)).toMatchObject({ ok: false });
    }
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("switches only after checking the old mandate is still unpaid at Razorpay", async () => {
    const input = { ...standard, replaceUnpaidId: oldId };
    mocks.owned.mockResolvedValue({
      providerId: "sub_previous",
      state: "created",
    });
    matchPrice();
    mocks.fetch.mockResolvedValueOnce(
      Response.json({ status: "authenticated", paid_count: 0 }),
    );
    expect(await openRazorpayCheckout(input)).toMatchObject({ ok: false });
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.updateMany).not.toHaveBeenCalled();
    matchPrice();
    for (const data of [
      { status: "created", paid_count: 0 },
      { status: "cancelled" },
      { id: "sub_new" },
    ])
      mocks.fetch.mockResolvedValueOnce(Response.json(data));
    expect(await openRazorpayCheckout(input)).toMatchObject({
      ok: true,
      session: { providerId: "sub_new" },
    });
    expect(mocks.owned).toHaveBeenCalledWith({
      where: {
        id: oldId,
        userId: "learner",
        planId: { not: "plan_fixture" },
      },
    });
  });
  it("verifies callback signatures against the learner's stored subscription", async () => {
    const signature = createHmac("sha256", "fixture")
      .update("pay_example|sub_example")
      .digest("hex");
    const input = { checkoutId: id, paymentId: "pay_example", signature };
    expect(await verifyWalletCheckout(input)).toEqual({ ok: false });
    expect(mocks.owned).toHaveBeenCalledWith({
      where: { id, userId: "learner" },
    });
    mocks.owned.mockResolvedValue({ id, providerId: "sub_example" });
    expect(await verifyWalletCheckout(input)).toEqual({ ok: true });
    expect(
      await verifyWalletCheckout({ ...input, paymentId: "pay_different" }),
    ).toEqual({ ok: false });
  });
});
