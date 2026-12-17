import { describe, expect, it, vi } from "vitest";
import {
  advanced,
  includedChat,
  meteredOperation,
  evaRevision,
  defaults,
  economy,
  headroom,
  limits,
  maximumCost,
  MICRO,
  policySchema,
  tokenCost,
} from "@/server/ai/eva-policy";
import { conversationMemory } from "@/server/ai/eva-memory";
import {
  offerFor,
  practicePrices,
  reviewedPaperPrice,
} from "@/shared/eva-training";
import { readClaudeStream } from "@/server/ai/eva-stream";
import { structuredScope } from "@/server/ai/eva-spend";
vi.mock("@/server/db", () => ({ prisma: {} }));

describe("EVA financial policy", () => {
  it("keeps existing generation routes and prices during an included-chat rollout", () => {
    try {
      vi.stubEnv("EVA_INCLUDED_CHAT", "chat-only");
      expect(includedChat()).toBe(true);
      expect(evaRevision()).toBe(false);
      expect(meteredOperation("eva_support_reply")).toBe(true);
      for (const op of ["daily_exam_questions", "question_novelty_review", "assessment_coaching", "study_plan"])
        expect(meteredOperation(op)).toBe(false);
      vi.stubEnv("EVA_INCLUDED_CHAT", "false");
      expect(includedChat()).toBe(false);
      expect(meteredOperation("eva_support_reply")).toBe(false);
      vi.stubEnv("EVA_INCLUDED_CHAT", "true");
      expect(includedChat()).toBe(true);
      expect(meteredOperation("daily_exam_questions")).toBe(true);
    } finally { vi.unstubAllEnvs(); }
  });
  it.each([false, true])("constrains all three buckets for Pro=%s", (pro) => {
    const plan = limits(defaults, pro);
    expect(plan.total).toBe(pro ? 1125 : 150);
    expect(plan.perCredit * (pro ? 750 : 100)).toBe(plan.training);
    const rows = [
      { bucket: "chat", committed: plan.chat * MICRO },
      { bucket: "assessment", committed: plan.assessment * MICRO },
    ];
    expect(headroom(rows, "chat", defaults, pro)).toBe(0);
    expect(headroom(rows, "assessment", defaults, pro)).toBe(0);
    expect(headroom(rows, "training", defaults, pro)).toBe(
      plan.training * MICRO,
    );
    expect(headroom(rows, "topup", defaults, pro, 10)).toBe(10 * MICRO);
    expect(
      headroom(
        [{ bucket: "training", committed: plan.total * MICRO }],
        "chat",
        defaults,
        pro,
      ),
    ).toBe(0);
  });
  it("rejects unsafe administrative overrides and unknown routes", () => {
    for (const key of [
      "standardChat",
      "standardTraining",
      "proAssessment",
      "proLimit",
    ] as const)
      expect(
        policySchema.safeParse({ ...defaults, [key]: defaults[key] + 1 })
          .success,
      ).toBe(false);
    expect(() => structuredScope("generate_questions")).toThrow();
    expect(() => structuredScope("study_plan", "id")).toThrow();
    expect(() => maximumCost("unknown", "x", 20, 100)).toThrow();
    expect(() => maximumCost(economy, "a".repeat(50000), 20, 100)).toThrow();
    expect(() =>
      tokenCost(advanced, { input: 15, cached: 16, output: 1 }, 100),
    ).toThrow();
  });
  it("prices input, output, cache reads and cache creation", () => {
    expect(
      tokenCost(
        economy,
        { input: 3000, cached: 1000, written: 1000, output: 300 },
        100,
      ),
    ).toBe(38500);
    expect(
      tokenCost(advanced, { input: 1000, cached: 0, output: 100 }, 100),
    ).toBe(300000);
    expect(maximumCost(economy, "test", 480, 100)).toBeGreaterThan(30000);
  });
  it("benchmarks 1,000 turns with no cache discount at the planning exchange rate", () => {
    const mix = [
      [150, 0, 0],
      [300, 850, 150],
      [250, 1350, 260],
      [200, 2450, 340],
      [100, 4100, 300],
    ];
    const inr =
      mix.reduce(
        (sum, [count, input, output]) =>
          sum + count * tokenCost(economy, { input, output, cached: 0 }, 100),
        0,
      ) / MICRO;
    expect(inr).toBeCloseTo(25.325, 3);
    for (const pro of [false, true]) {
      const plan = limits(defaults, pro);
      expect((inr / 850) * plan.replies).toBeLessThan(plan.chat);
      const stress =
        tokenCost(economy, { input: 4100, output: 480, cached: 0 }, 100) /
        MICRO;
      expect(stress * plan.replies).toBeGreaterThan(plan.chat);
    }
    expect(offerFor("180 question mock exam")?.kind).toBe("exam");
  });
  it("counts requests against fair use even on partial failures", () => {
    expect(
      headroom(
        [{ bucket: "chat", committed: 15 }],
        "chat",
        { ...defaults, standardLimit: 1 },
        false,
      ),
    ).toBe(0);
  });
  it("keeps conversation context bounded on turn 500", () => {
    const memory = conversationMemory(
      Array.from({ length: 500 }, (_, n) => ({
        prompt: n + " " + "test".repeat(200),
        reply: "detail".repeat(1000),
      })),
      "test",
    );
    expect(JSON.stringify(memory).length).toBeLessThan(1700);
    expect(memory.last?.[0]).toMatch(/^0 /);
    expect(memory.earlierTopics).not.toContain("499 ");
  });
  it("quotes only explicit, supported sizes and matches the topic", () => {
    expect(
      offerFor("I am struggling with Indian Constitution questions."),
    ).toMatchObject({
      count: 25,
      minutes: 20,
      credits: 3,
      topic: "Indian Constitution",
    });
    expect(offerFor("What is gravity?")).toBeNull();
    expect(offerFor("Prepare 40 questions on physics")).toBeNull();
    expect(offerFor("Generate study notes on atoms")?.credits).toBe(1);
    expect(offerFor("give me a full solution")?.credits).toBe(2);
    expect(offerFor("Plan today's training")?.credits).toBe(1);
    expect(offerFor("advanced analysis")?.credits).toBe(3);
    for (const [n, cost] of Object.entries(practicePrices)) {
      expect(offerFor(n + " questions on geography")?.credits).toBe(cost);
      expect(reviewedPaperPrice(+n)).toBe(cost);
    }
  });
  it("reconstructs split UTF-8 and uses cumulative output once", async () => {
    const events = [
      {
        type: "message_start",
        message: {
          usage: {
            input_tokens: 30,
            cache_read_input_tokens: 100,
            cache_creation_input_tokens: 10,
          },
        },
      },
      {
        type: "content_block_delta",
        delta: { type: "text_delta", text: "Hello 😊" },
      },
      { type: "message_delta", usage: { output_tokens: 9 } },
      {
        type: "message_delta",
        usage: { output_tokens: 13 },
        delta: { stop_reason: "end_turn" },
      },
      { type: "message_stop" },
    ];
    const data = new TextEncoder().encode(
      events.map((e) => "data: " + JSON.stringify(e) + "\n\n").join(""),
    );
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        for (const byte of data) c.enqueue(Uint8Array.of(byte));
        c.close();
      },
    });
    const meter = {};
    expect(await readClaudeStream(body, () => {}, meter)).toBe("Hello 😊");
    expect(meter).toMatchObject({
      usage: { input: 140, cached: 100, written: 10, output: 13 },
    });
    await expect(
      readClaudeStream(new Response("data: {}\n").body!, () => {}, {}),
    ).rejects.toThrow();
  });
});
