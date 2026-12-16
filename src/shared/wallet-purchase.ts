import { MAX_STORED_PAPERS } from "@/shared/daily-workload";
import { standardBundles } from "./training-wallet";
import { z } from "zod";
export const walletAgreementVersion = "2026-12-16.1";
export const livePurchaseConsent = z.object({
  agreement: z.literal(walletAgreementVersion),
  replaceRenewalId: z.uuid().optional(),
  replaceUnpaidId: z.uuid().optional(),
});
export type PaymentSession = {
  checkoutId: string;
  providerId: string;
  keyId: string;
  kind: "plan" | "pack";
  amountPaise: number;
  description: string;
};
export const walletPurchase = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("plan"),
    id: z.uuid(),
    plan: z.enum(["STANDARD_MONTHLY", "PRO_MONTHLY"]),
    credits: z.number().int().optional(),
    months: z.union([z.literal(1), z.literal(12)]).default(1),
    switchAt: z.iso.datetime().optional(),
    schedule: z
      .object({
        targetId: z.string(),
        count: z.number().int().min(1).max(MAX_STORED_PAPERS),
        startMinutes: z.number().int().min(0).max(1439),
      })
      .optional(),
  }),
  z.object({
    kind: z.literal("pack"),
    id: z.uuid(),
    counts: z.array(z.number().int().min(0).max(99)).length(3),
  }),
]).refine(order => order.kind === "pack" || order.credits === undefined || (order.plan === "PRO_MONTHLY" ? order.credits === 750 : standardBundles.some(b => b.credits === order.credits)), "Choose an available bundle.");
