/** Requires a migrated, disposable local database. Never loads the project's live .env. */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mock } from "node:test";
mock.method(
  createRequire(import.meta.url)("next/cache"),
  "unstable_cache",
  (fn: unknown) => fn,
);
mock.method(
  createRequire(import.meta.url)("next/headers"),
  "cookies",
  async () => ({ get: () => undefined }),
);
import { randomUUID } from "node:crypto";
const url = new URL(process.env.EVA_TEST_DATABASE_URL!);
if (
  url.hostname !== "127.0.0.1" ||
  url.username !== "eva_check" ||
  url.port !== "15669" ||
  url.pathname !== "/postgres"
)
  throw new Error("Use the isolated EVA verification cluster.");
process.env.DATABASE_URL = url.href;
process.env.EVA_INCLUDED_CHAT = "verified";
process.env.AI_FEATURES_ENABLED = "true";
process.env.ANTHROPIC_API_KEY = "test-key-never-sent";
const { prisma } = await import("../src/server/db");
const { reserveSpend, settleSpend, checkFunding, cycle } =
  await import("../src/server/ai/eva-spend");
const { economy, MICRO } = await import("../src/server/ai/eva-policy");
const { lockAccount, chargeActivity, settlePreparation } =
  await import("../src/server/platform/training-wallet");
const { paidSupportAnswer } =
  await import("../src/server/platform/eva-support");
const { streamEva } = await import("../src/server/ai/eva-stream");
const { conversation } =
  await import("../src/server/platform/eva-conversation");

const oldFetch = globalThis.fetch;
let calls = 0;
globalThis.fetch = async (_url, opts) => {
  calls++;
  const streaming = JSON.parse(String(opts!.body)).stream;
  if (!streaming)
    return Response.json({
      content: [
        {
          type: "text",
          text: JSON.stringify({
            action: "answer",
            reply: "Go to Dream Book.",
          }),
        },
      ],
      usage: { input_tokens: 910, output_tokens: 90 },
    });
  const events = [
    {
      type: "message_start",
      message: { usage: { input_tokens: 320, cache_read_input_tokens: 200 } },
    },
    {
      type: "content_block_delta",
      delta: { type: "text_delta", text: "Two equal parts." },
    },
    {
      type: "message_delta",
      delta: { stop_reason: "end_turn" },
      usage: { output_tokens: 20 },
    },
    { type: "message_stop" },
  ];
  return new Response(
    events.map((e) => "data: " + JSON.stringify(e) + "\n\n").join(""),
  );
};
try {
  const user = await prisma.user.create({
    data: {
      role: "STUDENT",
      name: "Test Learner",
      email: randomUUID() + "@example.invalid",
      passwordHash: "disabled",
      subscription: {
        create: {
          plan: "STANDARD_MONTHLY",
          status: "ACTIVE",
          endsAt: new Date(Date.now() + 28 * 86400000),
          features: { monthlyCredits: 0, extraCredits: 0 },
        },
      },
    },
    include: { subscription: true },
  });
  const userId = user.id;
  const read = () =>
    prisma.subscription.findUniqueOrThrow({ where: { userId } });
  const scope = {
    userId,
    category: "chat" as const,
    requestKey: randomUUID(),
    operation: "eva_mentor_chat",
  };
  const call = {
    ...scope,
    provider: "anthropic",
    model: economy,
    payload: "abc",
    output: 480,
  };
  const chat = {
    userId,
    examId: "general",
    threadId: randomUUID(),
    requestId: randomUUID(),
    question: "Explain a fraction",
  };
  let text = "";
  for (let i = 0; i < 2; i++)
    await conversation(chat, new AbortController().signal, (d) => (text += d));
  assert.equal(text, "Two equal parts.Two equal parts.");
  assert.equal(calls, 1);
  assert.equal(
    (await prisma.activityCharge.findFirstOrThrow({ where: { userId } })).cost,
    0,
  );
  const answer = await paidSupportAnswer({
    userId,
    requestId: randomUUID(),
    plan: "STANDARD_MONTHLY",
    message: "how do I set a dream?",
    createdAt: new Date(),
    attached: false,
  });
  assert.equal(answer.cost, 0);
  assert.equal(calls, 2);
  assert.deepEqual((await read()).features, user.subscription!.features);
  console.log("PASS chat, replay and support at zero credits");
  const baseline = await reserveSpend(call);
  await settleSpend(baseline, { input: 200, cached: 0, output: 20 }, false);
  const spend = await prisma.aiSpend.findUniqueOrThrow({
    where: { id: baseline.id },
  });
  assert.equal(spend.actual, 3000);
  assert.equal(spend.status, "FAILED");
  await assert.rejects(reserveSpend(call));
  const existing = await prisma.aiSpend.aggregate({
    where: { userId },
    _sum: { committed: true },
  });
  const fill = 30 * MICRO - existing._sum.committed! - baseline.reserved;
  await prisma.aiSpend.create({
    data: {
      userId,
      requestKey: randomUUID(),
      period: cycle(user.subscription),
      tier: "Standard",
      bucket: "chat",
      operation: "fixture",
      provider: "openai",
      model: "fixture",
      fx: 100,
      committed: fill,
      reserved: fill,
    },
  });
  const results = await Promise.allSettled(
    Array.from({ length: 12 }, () =>
      reserveSpend({ ...call, requestKey: randomUUID() }),
    ),
  );
  const ok = results.filter((r) => r.status === "fulfilled");
  assert.equal(ok.length, 1);
  await settleSpend(ok[0].value, undefined, false);
  const sum = await prisma.aiSpend.aggregate({
    where: { userId, bucket: "chat" },
    _sum: { committed: true },
  });
  assert.equal(sum._sum.committed, 30 * MICRO);
  await assert.rejects(
    streamEva(
      { ...scope, requestKey: randomUUID() },
      "hi",
      "test",
      new AbortController().signal,
      () => {},
    ),
  );
  assert.equal(calls, 2);
  assert.equal(
    (await prisma.aiSpend.findUniqueOrThrow({ where: { id: ok[0].value.id } }))
      .status,
    "UNKNOWN",
  );
  console.log(
    "PASS concurrent final allowance, combined provider cap, failed spend, unknown hold and retry",
  );
  const assessment = await reserveSpend({
    ...call,
    category: "assessment",
    requestKey: randomUUID(),
  });
  assert.equal(assessment.bucket, "assessment");
  await prisma.subscription.update({
    where: { userId },
    data: { features: { monthlyCredits: 100, extraCredits: 2 } },
  });
  const train = {
    ...call,
    category: "training" as const,
    operation: "study_plan",
    credits: 1,
    requestKey: randomUUID(),
  };
  const hold = await reserveSpend(train);
  assert.equal(hold.bucket, "training");
  await settleSpend(hold, { input: 900, cached: 0, output: 100 }, true);
  await assert.rejects(
    prisma.$transaction(async (tx) => {
      await lockAccount(tx, userId);
      await checkFunding(tx, userId, train.requestKey, 1);
      await chargeActivity(tx, userId, train.requestKey, 1);
      throw Error("Simulate delivery rollback");
    }),
    /Simulate delivery rollback/,
  );
  assert.deepEqual((await read()).features, {
    monthlyCredits: 100,
    extraCredits: 2,
  });
  assert.equal(
    (await prisma.aiSpend.findUniqueOrThrow({ where: { id: hold.id } })).actual,
    14000,
  );
  const { reserveJob,withPreparation }=await import("../src/server/ai/job-spend");
  const {authorModel}=await import("../src/server/ai/eva-policy");
  const shared={operation:"generate_topic_notes",provider:"openai",model:authorModel,payload:"public",output:2000,requestKey:randomUUID()};
  await assert.rejects(reserveJob({...shared,operation:"unknown"}));
  await assert.rejects(reserveJob({...shared,operation:"daily_exam_questions"}));
  const simultaneous=await Promise.allSettled([reserveJob(shared),reserveJob(shared)]);
  assert.equal(simultaneous.filter(row=>row.status==="fulfilled").length,1);
  const held=await prisma.aiSpend.findFirstOrThrow({where:{bucket:"shared"}});
  assert.equal(held.userId,null);
  await settleSpend(held,undefined,false);
  const month=held.period;
  const testReservation=await prisma.aiSpend.create({data:{
    requestKey:randomUUID(),provider:"openai",model:authorModel,operation:"test",period:month,tier:"Platform",bucket:"shared",
    reserved:500*MICRO-held.reserved*2,committed:500*MICRO-held.reserved*2,fx:100
  }});
  const race=await Promise.allSettled([reserveJob({...shared,requestKey:randomUUID()}),reserveJob({...shared,requestKey:randomUUID()})]);
  assert.equal(race.filter(r=>r.status==="fulfilled").length,1);
  assert.equal((await prisma.aiSpend.aggregate({where:{bucket:"shared"},_sum:{committed:true}}))._sum.committed,500*MICRO);
  await prisma.aiSpend.delete({where:{id:testReservation.id}});
  const exam=await prisma.exam.create({data:{code:randomUUID(),name:"Isolated test"}});
  const target=await prisma.candidateExamTarget.create({data:{examId:exam.id,userId,targetYear:2027}});
  const sitting=randomUUID();
  const job=await prisma.paperPreparation.create({data:{id:randomUUID(),targetId:target.id,sittingKey:sitting,day:"2026-12-18",examId:exam.id,
    part:"A",section:0,slot:0,kind:"SINGLE_CHOICE",batch:0,quantity:6,lease:randomUUID()}});
  const prepare=()=>withPreparation(job,()=>reserveJob({...shared,operation:"daily_exam_questions",examId:exam.id}));
  await assert.rejects(prepare());
  const order=await prisma.activityCharge.create({data:{userId,examId:exam.id,operation:"prepare/"+sitting,paperState:"pending",
    cost:10,paperDebit:{monthly:10,earned:0,purchased:0,cycle:cycle(await read()),day:job.day,slot:0,targetId:target.id}}});
  const author=await prepare();
  assert.equal(author.bucket,"training");
  assert.equal(author.userId,userId);
  await assert.rejects(prepare());
  await settleSpend(author,{input:550,output:1530,cached:0},true);
  const other=await withPreparation({...job,failures:1},()=>reserveJob({...shared,operation:"answer_review_openai",provider:"anthropic",model:economy,examId:exam.id}));
  assert.equal(other.period,author.period);
  await settleSpend(other,undefined,false);
  await prisma.activityCharge.update({where:{userId_operation:{userId,operation:order.operation}},data:{paperState:"refunded"}});
  await assert.rejects(withPreparation({...job,failures:2},()=>reserveJob({...shared,operation:"daily_exam_questions",examId:exam.id})));
  assert.deepEqual((await read()).features,{monthlyCredits:100,extraCredits:2});
  console.log("PASS shared cap races, duplicate reservation, cross-provider paper funding and cancelled order");
  const key = randomUUID();
  await prisma.activityCharge.create({
    data: {
      userId,
      operation: "prepare/" + key,
      paperState: "pending",
      cost: 0,
      paperDebit: { confirmedCost: 15 },
    },
  });
  const deliver = () =>
    prisma.$transaction(async (tx) => {
      await lockAccount(tx, userId);
      await settlePreparation(tx, userId, key, 10, "delivered");
    });
  await Promise.all([deliver(), deliver()]);
  assert.deepEqual((await read()).features, {
    monthlyCredits: 85,
    extraCredits: 2,
  });
  console.log(
    "PASS assessment separation, failed delivery rollback with retained cost, exactly-once paper charge",
  );
  await prisma.subscription.update({
    where: { userId },
    data: {
      endsAt: new Date(0),
      features: { monthlyCredits: 85, extraCredits: 2 },
    },
  });
  await assert.rejects(reserveSpend({ ...call, requestKey: randomUUID() }));
  await assert.rejects(reserveSpend({ ...train, requestKey: randomUUID() }));
  await prisma.billingCheckout.create({
    data: {
      id: randomUUID(),
      product: "TOPUP",
      userId,
      amountPaise: 2000,
      credits: 2,
      expiresAt: new Date(),
      charges: {
        create: { id: randomUUID(), amountPaise: 2000, paidAt: new Date() },
      },
    },
  });
  const purchased = await reserveSpend({ ...train, requestKey: randomUUID() });
  assert.equal(purchased.bucket, "topup");
  assert.equal(purchased.period, "lifetime");
  await prisma.billingCharge.updateMany({
    where: { checkout: { userId } },
    data: { refundedPaise: 2000 },
  });
  await assert.rejects(reserveSpend({ ...train, requestKey: randomUUID() }));
  console.log(
    "PASS expired membership, separately funded extras and refund reversal",
  );
} finally {
  globalThis.fetch = oldFetch;
  await prisma.$disconnect();
}
