import { z } from "zod";

// "verified" uses bank prices only for complete matches. "true" is inventory-only.
export const inventoryOnly = () => process.env.EVA_INCLUDED_CHAT === "true";
export const verifiedRollout = () => process.env.EVA_INCLUDED_CHAT === "verified";
export const evaRevision = () => inventoryOnly() || verifiedRollout();
export const includedChat = () => evaRevision() || process.env.EVA_INCLUDED_CHAT === "chat-only";
export const meteredOperation = (operation: string) =>
  inventoryOnly() || (includedChat() && operation === "eva_support_reply") ||
  (verifiedRollout() && ["study_notes","study_plan","assessment_coaching","assessment_strategy"].includes(operation));
export const MICRO = 1_000_000;
export const economy = "claude-haiku-5-5";
export const authorModel = "gpt-6-luna";
export const advanced = "claude-sonnet-5-5";
export const policyEvent = "EVA_BUDGET_POLICY";
const cap = (max: number) => z.coerce.number().int().min(0).max(max);
export const policySchema = z.object({
  shared: cap(500).default(500),
  standardChat: cap(30),
  standardAssessment: cap(20),
  standardTraining: cap(100),
  proChat: cap(150),
  proAssessment: cap(75),
  proTraining: cap(900),
  standardLimit: cap(600),
  proLimit: cap(3000),
  routing: z.enum(["economy", "adaptive", "paused"]),
  fx: z.coerce.number().int().min(100).max(250),
});
export type Policy = z.infer<typeof policySchema>;
export const defaults: Policy = {
  shared: 500,
  standardChat: 30,
  standardAssessment: 20,
  standardTraining: 100,
  standardLimit: 600,
  proChat: 150,
  proAssessment: 75,
  proTraining: 900,
  proLimit: 3000,
  routing: "adaptive",
  fx: 100,
};
export function limits(policy: Policy, pro: boolean) {
  const chat = pro ? policy.proChat : policy.standardChat;
  const assessment = pro ? policy.proAssessment : policy.standardAssessment;
  const training = pro ? policy.proTraining : policy.standardTraining;
  return {
    chat,
    assessment,
    training,
    total: chat + assessment + training,
    replies: pro ? policy.proLimit : policy.standardLimit,
    perCredit: pro ? 1.2 : 1,
  };
}
export type Tokens = {
  input: number;
  output: number;
  cached: number;
  written?: number;
};
// Input is inclusive of cache hits and cache creation. Prices in USD per million tokens.
const rates: Record<string, readonly number[]> = {
  [authorModel]: [0.1, 0.5, 0.01, 0.125],
  [economy]: [0.1, 0.5, 0.01, 0.125],
  [advanced]: [2, 10, 0.1, 2.5],
  "gpt-6.2-sol": [2, 10, 0.1, 2.5],
};
export function tokenCost(model: string, u: Tokens, fx: number) {
  const p = rates[model],
    w = u.written ?? 0;
  if (
    !Array.isArray(p) ||
    ![u.input, u.output, u.cached, w].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) ||
    u.input < u.cached + w ||
    u.input > 100000
  )
    throw new Error("Unpriced usage");
  return Math.ceil(
    ((u.input - u.cached - w) * p[0] +
      u.output * p[1] +
      u.cached * p[2] +
      w * p[3]) *
      fx,
  );
}
export function maximumCost(
  model: string,
  encoded: string,
  output: number,
  fx: number,
) {
  // UTF-8 byte bound plus protocol / role overhead, even on a first cache write.
  const input = Buffer.byteLength(encoded) + 1024;
  if (input > 48000 || output > (model===authorModel?12000:6000) || output < 1)
    throw new Error("Request outside metered envelope");
  return tokenCost(model, { input, output, cached: 0, written: input }, fx);
}
export type Bucket =
  "chat" | "assessment" | "training" | "topup" | "referral" | "promotion";
export type SpendRow = { bucket: string; committed: number; requests?: number };
export function headroom(
  rows: SpendRow[],
  bucket: Bucket,
  policy: Policy,
  pro: boolean,
  independentCap = 0,
) {
  const l = limits(policy, pro);
  const used = rows
    .filter((r) => r.bucket === bucket)
    .reduce((s, r) => s + r.committed, 0);
  if (bucket !== "chat" && bucket !== "assessment" && bucket !== "training")
    return independentCap * MICRO - used;
  const total = rows
    .filter((r) => ["chat", "training", "assessment"].includes(r.bucket))
    .reduce((s, r) => s + r.committed, 0);
  if (
    bucket === "chat" &&
    rows
      .filter((r) => r.bucket === "chat")
      .reduce((n, r) => n + (r.requests ?? 1), 0) >= l.replies
  )
    return 0;
  return Math.min(l[bucket] * MICRO - used, l.total * MICRO - total);
}
