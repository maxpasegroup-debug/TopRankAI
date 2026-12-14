import { MAX_STORED_PAPERS } from "@/shared/daily-workload";
import { z } from "zod";
export const walletAgreementVersion = "2026-12-09.1";
export const livePurchaseConsent = z.object({
  agreement: z.literal(walletAgreementVersion),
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
]);
