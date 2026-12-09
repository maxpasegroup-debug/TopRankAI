import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openRazorpayCheckout } from "@/server/actions/razorpay";

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  create: vi.fn(),
  findUnique: vi.fn(),
  updateMany: vi.fn(),
  transaction: vi.fn(),
  fetch: vi.fn(),
}));
vi.mock("@/server/auth/session", () => ({ requireAuth: mocks.user }));
vi.mock("@/server/db", () => ({
  prisma: {
    $transaction: mocks.transaction,
    billingCheckout: { updateMany: mocks.updateMany },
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
  mocks.transaction.mockImplementation((work) =>
    work({
      $queryRaw: vi.fn(),
      billingCheckout: {
        create: mocks.create,
        findUnique: mocks.findUnique,
        findFirst: vi.fn(),
      },
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("hosted checkout", () => {
  it("prices combined packs on the server and reuses the same checkout on retry", async () => {
    const url = "https://rzp.io/i/fixture";
    mocks.fetch.mockResolvedValueOnce(
      Response.json({ id: "plink_fixture", short_url: url }),
    );
    const input = { id, kind: "pack", counts: [1, 1, 0], amount: 1 };
    expect(await openRazorpayCheckout(input)).toEqual({ ok: true, url });
    const body = JSON.parse(mocks.fetch.mock.calls[0][1].body);
    expect(body).toMatchObject({
      amount: 340000,
      currency: "INR",
      accept_partial: false,
      reference_id: id,
      callback_url: "https://example.test/app/subscriptions",
    });
    const row = mocks.create.mock.calls[0][0].data;
    expect(row.credits).toBe(300);
    mocks.findUnique.mockResolvedValue({
      ...row,
      state: "created",
      checkoutUrl: url,
    });
    expect(await openRazorpayCheckout(input)).toEqual({ ok: true, url });
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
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
});
