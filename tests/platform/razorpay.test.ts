import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleRazorpayEvent } from "@/server/platform/razorpay-events";
import {
  validCheckoutSignature,
  validWebhook,
} from "@/server/platform/razorpay";

const db = vi.hoisted(() => ({
  billingCharge: { findUnique: vi.fn(), upsert: vi.fn(), count: vi.fn() },
  billingCheckout: {
    findUnique: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    update: vi.fn(),
  },
  subscription: { findUnique: vi.fn(), upsert: vi.fn() },
  $transaction: vi.fn(),
  $queryRaw: vi.fn(),
}));
vi.mock("@/server/db", () => ({ prisma: db }));
const order = {
  id: "26421c4d-9106-4cfa-ae2b-52e95699e138",
  userId: "learner",
  providerId: "plink_example",
  planId: null,
  product: "TOPUP",
  state: "created",
  amountPaise: 120000,
  credits: 100,
};
const payment = {
  id: "pay_example",
  status: "captured",
  currency: "INR",
  amount: 120000,
  amount_refunded: 0,
  created_at: 1800000000,
};
const link = {
  entity: { id: order.providerId, reference_id: order.id, status: "paid" },
};
const paid = {
  event: "payment_link.paid",
  payload: { payment_link: link, payment: { entity: { id: payment.id } } },
};
const refunded = {
  event: "refund.processed",
  payload: { refund: { entity: { payment_id: payment.id } } },
};
const gatewayFetch = vi.fn();
function providerResult(value: unknown) {
  gatewayFetch.mockResolvedValueOnce(Response.json(value));
}

describe("Razorpay wallet settlement", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("RAZORPAY_KEY_ID", "fixture");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "fixture");
    vi.stubGlobal("fetch", gatewayFetch);
    db.$transaction.mockImplementation((work) => work(db));
    db.billingCheckout.findUnique.mockResolvedValue(order);
    db.billingCheckout.findUniqueOrThrow.mockResolvedValue(order);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("accepts only a signature over the original bytes", () => {
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "local-fixture");
    const raw = Buffer.from(JSON.stringify(paid));
    const mac = createHmac("sha256", "local-fixture").update(raw).digest("hex");
    expect(validWebhook(raw, mac)).toBe(true);
    expect(validWebhook(Buffer.concat([raw, Buffer.from(" ")]), mac)).toBe(
      false,
    );
    expect(validWebhook(raw, "invalid")).toBe(false);
  });

  it("credits a confirmed top-up once across duplicate deliveries", async () => {
    db.billingCharge.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ checkoutId: order.id, refundedPaise: 0 });
    providerResult(payment);
    await handleRazorpayEvent(paid);
    providerResult(payment);
    await handleRazorpayEvent(paid);
    expect(db.subscription.upsert).toHaveBeenCalledTimes(1);
    expect(
      db.subscription.upsert.mock.calls[0][0].update.features.extraCredits,
    ).toBe(100);
    expect(db.billingCharge.upsert).toHaveBeenCalledTimes(1);
  });

  it("settles an order callback and a repeated webhook once, for the same captured order", async () => {
    const remoteId = "order_example";
    const local = { ...order, providerId: remoteId };
    db.billingCheckout.findUnique.mockResolvedValue(local);
    db.billingCheckout.findUniqueOrThrow.mockResolvedValue(local);
    const event = {
      event: "order.paid",
      payload: {
        order: { entity: { id: remoteId, receipt: order.id } },
        payment: { entity: { id: payment.id } },
      },
    };
    providerResult({ ...payment, order_id: "order_other" });
    await expect(handleRazorpayEvent(event)).rejects.toThrow(
      "Capture mismatch",
    );
    expect(db.billingCharge.upsert).not.toHaveBeenCalled();
    db.billingCharge.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ checkoutId: order.id, refundedPaise: 0 });
    for (let attempt = 0; attempt < 2; attempt++) {
      providerResult({ ...payment, order_id: remoteId });
      await handleRazorpayEvent(event);
    }
    expect(db.subscription.upsert).toHaveBeenCalledTimes(1);
    expect(db.billingCharge.upsert).toHaveBeenCalledTimes(1);
    const signature = createHmac("sha256", "fixture")
      .update(remoteId + "|" + payment.id)
      .digest("hex");
    expect(validCheckoutSignature(remoteId, payment.id, signature)).toBe(true);
    expect(validCheckoutSignature("order_other", payment.id, signature)).toBe(
      false,
    );
  });

  it("deducts only the additional portion of a partial refund", async () => {
    const receipt = { checkoutId: order.id, refundedPaise: 12000 };
    db.billingCharge.findUnique.mockResolvedValue(receipt);
    db.subscription.findUnique.mockResolvedValue({
      features: { extraCredits: 61 },
    });
    providerResult({ ...payment, amount_refunded: 36000 });
    await handleRazorpayEvent(refunded);
    expect(
      db.subscription.upsert.mock.calls[0][0].update.features.extraCredits,
    ).toBe(41);
    expect(db.billingCharge.upsert.mock.calls[0][0].update.refundedPaise).toBe(
      36000,
    );
  });

  it("withholds access for a mismatched amount or an authorization without capture", async () => {
    for (const change of [{ amount: 1 }, { status: "authorized" }]) {
      providerResult({ ...payment, ...change });
      await expect(handleRazorpayEvent(paid)).rejects.toThrow(
        "Capture mismatch",
      );
    }
    expect(db.subscription.upsert).not.toHaveBeenCalled();
  });

  it("protects the newer monthly allowance when an older charge is delivered late", async () => {
    const mandate = {
      ...order,
      providerId: "sub_example",
      planId: "plan_example",
      product: "STANDARD_MONTHLY",
    };
    db.billingCheckout.findUnique.mockResolvedValue(mandate);
    db.billingCheckout.findUniqueOrThrow.mockResolvedValue(mandate);
    const deliver = async (end: number, id: string) => {
      providerResult({ ...payment, id });
      await handleRazorpayEvent({
        event: "subscription.charged",
        payload: {
          subscription: {
            entity: {
              id: mandate.providerId,
              plan_id: mandate.planId,
              status: "active",
              current_end: end,
              notes: { toprank_checkout: order.id },
            },
          },
          payment: { entity: { id } },
        },
      });
    };
    await deliver(1900000000, "pay_new");
    const updated = db.subscription.upsert.mock.calls[0][0].update;
    expect(updated.features.monthlyCredits).toBe(100);
    db.subscription.findUnique.mockResolvedValue({
      ...updated,
      features: { ...updated.features, monthlyCredits: 76 },
    });
    await deliver(1890000000, "pay_old");
    expect(db.subscription.upsert).toHaveBeenCalledTimes(1);
    expect(db.billingCharge.upsert).toHaveBeenCalledTimes(2);
  });
});
