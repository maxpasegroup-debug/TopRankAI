import { createHmac, timingSafeEqual } from "node:crypto";
import { membershipQuote, trainingPlans, type BillingMonths, type TrainingPlan } from "@/shared/training-wallet";

export function liveCheckoutEnabled() {
  return (
    process.env.RAZORPAY_CHECKOUT_ENABLED === "true" &&
    !!process.env.RAZORPAY_KEY_ID?.startsWith("rzp_live_") &&
    !!process.env.RAZORPAY_KEY_SECRET &&
    !!process.env.RAZORPAY_WEBHOOK_SECRET
  );
}

export function razorpayPlan(code: TrainingPlan) {
  return code === "STANDARD_MONTHLY"
    ? process.env.RAZORPAY_STANDARD_PLAN_ID
    : process.env.RAZORPAY_PRO_PLAN_ID;
}

export function validWebhook(raw: Buffer, signature: string | null) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(raw).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}

export function validCheckoutSignature(
  providerId: string,
  paymentId: string,
  signature: string,
) {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  const message = providerId.startsWith("sub_")
    ? paymentId + "|" + providerId
    : providerId + "|" + paymentId;
  return timingSafeEqual(
    createHmac("sha256", secret).update(message).digest(),
    Buffer.from(signature, "hex"),
  );
}

export async function gateway<T>(path: string, body?: object): Promise<T> {
  const id = process.env.RAZORPAY_KEY_ID,
    secret = process.env.RAZORPAY_KEY_SECRET;
  if (!id || !secret) throw new Error("Gateway credentials missing");
  const response = await fetch("https://api.razorpay.com/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization:
        "Basic " + Buffer.from(id + ":" + secret).toString("base64"),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(7000),
  });
  if (!response.ok)
    throw new Error("Razorpay returned HTTP " + response.status);
  return response.json() as Promise<T>;
}

export async function checkPlan(code: TrainingPlan, credits: number = trainingPlans[code].credits, months: BillingMonths = 1) {
  const quote = membershipQuote(code, credits, months);
  const key = "RAZORPAY_" + (code === "PRO_MONTHLY" ? "PRO" : "STANDARD") + "_" + credits + "_" + (months === 12 ? "ANNUAL" : "MONTHLY") + "_PLAN_ID";
  const id = process.env[key] || (months === 1 && credits === trainingPlans[code].credits ? razorpayPlan(code) : undefined);
  if (!id || !/^plan_[a-zA-Z0-9]+$/.test(id))
    throw new Error("Monthly plan unavailable");
  const plan = await gateway<{
    interval: number;
    period: string;
    item: { amount: number; currency: string };
  }>("plans/" + id);
  if (
    plan.period !== (months === 12 ? "yearly" : "monthly") ||
    plan.interval !== 1 ||
    plan.item.currency !== "INR" ||
    plan.item.amount !== quote.rupees * 100
  ) {
    throw new Error("Monthly plan configuration does not match");
  }
  return id;
}
