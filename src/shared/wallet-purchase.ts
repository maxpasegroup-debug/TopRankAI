import { z } from "zod";
export const walletPurchase = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("plan"),
    id: z.uuid(),
    plan: z.enum(["STANDARD_MONTHLY", "PRO_MONTHLY"]),
    schedule: z
      .object({
        targetId: z.string(),
        count: z.number().int().min(1).max(8),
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
