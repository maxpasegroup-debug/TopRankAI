import { AsyncLocalStorage } from "node:async_hooks";
import { createHash, randomUUID } from "node:crypto";
import type { PaperPreparation } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import {
  balance,
  featureObject,
  lockAccount,
} from "@/server/platform/training-wallet";
import { rewardsWallet } from "@/server/platform/studio-rewards";
import {
  authorModel,
  economy,
  headroom,
  limits,
  maximumCost,
  MICRO,
  type Bucket,
} from "./eva-policy";
import {
  BudgetError,
  currentPolicy,
  cycle,
  purchasedAllowance,
  reserveSpend,
} from "./eva-spend";

const context = new AsyncLocalStorage<{
  job: PaperPreparation;
  index: number;
}>();
export function withPreparation<T>(
  job: PaperPreparation,
  work: () => Promise<T>,
) {
  return context.run({ job, index: 0 }, work);
}
type Call = {
  provider: string;
  model: string;
  operation: string;
  payload: string;
  output: number;
  examId?: string | null;
  userId?: string | null;
  requestKey?: string;
  scoringKey?: string;
  search?: boolean;
};
const shared = new Set([
  "eva_student_review",
  "official_syllabus_lookup",
  "official_paper_format",
  "official_paper_format_review",
  "generate_topic_notes",
  "generate_paper_questions",
  "generate_questions",
  "generate_exam_pattern",
  "answer_review_openai",
]);
const writing = new Set([
  "daily_exam_questions",
  "daily_exam_open_question",
  "daily_exam_open_review",
  "question_novelty_review",
  "answer_review_openai",
  "answer_review_stored",
]);
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const blocked = () => new BudgetError("No active funding for this AI request.");
const exhausted = () =>
  new BudgetError("AI budget reached. No additional provider call was made.");

export async function reserveJob(call: Call) {
  const { provider, model, operation } = call;
  if (
    (provider === "openai"
      ? authorModel
      : provider === "anthropic"
        ? economy
        : "") !== model
  )
    throw blocked();
  if (
    Boolean(call.search) !==
    ["official_syllabus_lookup", "official_paper_format"].includes(operation)
  )
    throw blocked();
  const current = context.getStore(),
    job = current?.job;
  if (job?.targetId && !job.sittingKey) throw blocked();
  const evaluation = operation === "daily_exam_evaluation";
  if (evaluation && (!call.userId || !call.requestKey)) throw blocked();
  // Older papers did not retain the order reference. Never send grading to the shared pool.
  if ((evaluation && !call.scoringKey) || operation === "exam_feedback") {
    if (!call.userId) throw blocked();
    return reserveSpend({
      ...call,
      userId: call.userId,
      requestKey: call.requestKey ?? randomUUID(),
      category: "assessment",
    });
  }
  if (
    job &&
    (!job.lease || (job.examId !== call.examId && call.examId != null))
  )
    throw blocked();
  if (job?.sittingKey || evaluation) {
    if (!evaluation && (!writing.has(operation) || !job?.targetId))
      throw blocked();
  } else if (!(
    shared.has(operation) ||
    (job &&
      ["RANKING", "DIAGNOSTIC"].includes(job.kind) &&
      writing.has(operation))
  ))
    throw blocked();
  const callId = current
    ? digest(
        [
          current.job.id,
          current.job.written,
          current.job.failures,
          current.index++,
          operation,
        ].join("/"),
      )
    : (call.requestKey ?? randomUUID());
  return prisma.$transaction(
    async (tx) => {
      if (
        job &&
        !(await tx.paperPreparation.findFirst({
          where: {
            id: job.id,
            lease: job.lease,
            state: "pending",
            sittingKey: job.sittingKey,
          },
          select: { id: true },
        }))
      )
        throw blocked();
      const key = evaluation ? call.scoringKey : job?.sittingKey;
      if (key) {
        const target = job?.targetId
          ? await tx.candidateExamTarget.findFirst({
              where: { id: job.targetId, examId: job.examId, active: true },
              select: { userId: true },
            })
          : null;
        const userId = evaluation ? call.userId : target?.userId;
        if (!userId || !call.examId) throw blocked();
        await lockAccount(tx, userId);
        const order = await tx.activityCharge.findUnique({
          where: { userId_operation: { userId, operation: "prepare/" + key } },
        });
        if (
          !order ||
          order.examId !== call.examId ||
          order.paperState !== (evaluation ? "delivered" : "pending")
        )
          throw blocked();
        const debit = featureObject(order.paperDebit);
        if (
          job &&
          (job.targetId !== debit.targetId ||
            job.day !== debit.day ||
            job.slot !== debit.slot)
        )
          throw blocked();
        const [monthly, earned, purchased] = [
          debit.monthly,
          debit.earned,
          debit.purchased,
        ].map((x) =>
          typeof x === "number" && Number.isSafeInteger(x) && x >= 0 ? x : NaN,
        );
        const cost =
          evaluation && typeof debit.confirmedCost === "number"
            ? debit.confirmedCost
            : order.cost;
        if (!cost || monthly + earned + purchased !== cost) throw blocked();
        const policy = await currentPolicy(tx);
        if (policy.routing === "paused") throw blocked();
        const sub = await tx.subscription.findUnique({ where: { userId } });
        const paid = balance(sub).current,
          pro = paid && sub?.plan === "PRO_MONTHLY";
        const reserved = maximumCost(
          model,
          call.payload,
          call.output,
          policy.fx,
        );
        // The order has already debited the wallet. Allocate each call against its original
        // sources and the same subscription/lifetime pools as interactive training.
        const funds: { bucket: Bucket; credits: number; cap: number }[] = [];
        if (monthly && paid && cycle(sub) === debit.cycle)
          funds.push({ bucket: "training", credits: monthly, cap: 0 });
        if (earned) {
          const rewards = await rewardsWallet(userId, tx);
          funds.push({
            bucket: "referral",
            credits: earned,
            cap: rewards.rows.reduce((n, r) => n + r.earned, 0),
          });
        }
        if (purchased) {
          const funded = await purchasedAllowance(tx, userId);
          const extras = Math.min(funded, purchased);
          if (extras)
            funds.push({ bucket: "topup", credits: extras, cap: funded });
          if (sub?.loginBonusAt && extras < purchased)
            funds.push({
              bucket: "promotion",
              credits: purchased - extras,
              cap: 10,
            });
        }
        const prefix = "paper/" + key + "/";
        const allocations = await tx.aiSpend.groupBy({
          by: ["bucket"],
          where: { userId, requestKey: { startsWith: prefix } },
          _sum: { committed: true },
        });
        const spent = allocations.reduce(
          (s, r) => s + (r._sum.committed ?? 0),
          0,
        );
        // Keep room for marking each open response after delivery.
        const grading = job
          ? await tx.paperPreparation.aggregate({
              where: { sittingKey: key, kind: { in: ["WRITTEN", "DRAWING"] } },
              _sum: { quantity: true },
            })
          : null;
        const margin =
          (grading?._sum.quantity ?? 0) * Math.ceil(policy.fx * 5000);
        const unit = limits(policy, pro).perCredit;
        if (
          spent + reserved + margin >
          Math.round((monthly * unit + earned + purchased) * MICRO)
        )
          throw exhausted();
        for (const { bucket, credits, cap } of funds) {
          const used =
            allocations.find((r) => r.bucket === bucket)?._sum.committed ?? 0;
          if (
            used + reserved >
            Math.round(credits * MICRO * (bucket === "training" ? unit : 1))
          )
            continue;
          const period = bucket === "training" ? cycle(sub) : "lifetime";
          const groups = await tx.aiSpend.groupBy({
            by: ["bucket"],
            where: { userId, period },
            _sum: { committed: true },
          });
          if (
            headroom(
              groups.map((r) => ({
                bucket: r.bucket,
                committed: r._sum.committed ?? 0,
              })),
              bucket,
              policy,
              pro,
              cap,
            ) < reserved
          )
            continue;
          return tx.aiSpend.create({
            data: {
              userId,
              period,
              tier: pro ? "Pro" : paid ? "Standard" : "Free",
              bucket,
              requestKey: prefix + callId,
              provider,
              model,
              operation,
              reserved,
              committed: reserved,
              fx: policy.fx,
            },
          });
        }
        throw exhausted();
      }
      // NULL user IDs are not unique in PostgreSQL. Lock the pool before checking both
      // the request key and the total, including unresolved holds and failed attempts.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(341771, 871)`;
      const period = new Date().toISOString().slice(0, 7),
        bucket = "shared";
      const policy = await currentPolicy(tx);
      if (policy.routing === "paused" || !policy.shared) throw blocked();
      const requestKey = "shared/" + callId;
      if (
        await tx.aiSpend.findFirst({
          where: { bucket, requestKey },
          select: { id: true },
        })
      )
        throw blocked();
      const used = await tx.aiSpend.aggregate({
        where: { bucket, period },
        _sum: { committed: true },
      });
      const base = maximumCost(model, call.payload, call.output, policy.fx);
      // One search at most. Reserve for the entire web context at the long rate.
      const reserved =
        base +
        (call.search
          ? Math.ceil((128000 * 0.25 + call.output * 0.25 + 10000) * policy.fx)
          : 0);
      if (reserved + (used._sum.committed ?? 0) > policy.shared * MICRO)
        throw exhausted();
      return tx.aiSpend.create({
        data: {
          period,
          bucket,
          tier: "Platform",
          operation,
          requestKey,
          provider,
          model,
          reserved,
          committed: reserved,
          fx: policy.fx,
        },
      });
    },
    { timeout: 20000, maxWait: 25000 },
  );
}
