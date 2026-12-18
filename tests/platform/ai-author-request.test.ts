import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { generateStructured } from "@/server/ai/providers";
import { checkQuestionNovelty } from "@/server/ai/question-novelty";

vi.mock("@/server/ai/job-spend",()=>({reserveJob:vi.fn(async()=>({}))}));
vi.mock("@/server/ai/eva-spend",()=>({settleSpend:vi.fn(),BudgetError:class extends Error{}}));
vi.mock("@/server/env", () => ({ getEnv: () => ({ OPENAI_API_KEY: "test", OPENAI_MODEL: "test", ANTHROPIC_API_KEY: "test", ANTHROPIC_REVIEW_MODEL: "test", AI_FEATURES_ENABLED: "true" }) }));
vi.mock("@/server/db", () => ({ prisma: { aIUsageLog: { create: vi.fn() } } }));
afterEach(() => { vi.unstubAllGlobals(); });

describe("OpenAI JSON requests", () => {
  it("includes the JSON instruction inside the input message for every feature", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_url: unknown, init: { body: string }) => {
      const request = JSON.parse(init.body);
      expect(request.text.format.type).toBe("json_object");
      expect(request.input[0].content[0].text).toMatch(/json/i);
      return Response.json({ output: [{ content: [{ type: "output_text", text: '{"subject":"Physics"}' }] }], usage: { input_tokens: 15, output_tokens: 8 } });
    }));
    const result = await generateStructured({ operation: "test", prompt: "Which subject covers motion?", system: "Identify the subject.", schema: z.object({ subject: z.string() }) });
    expect(result).toMatchObject({ ok: true, data: { subject: "Physics" } });
  });
});

describe("exam novelty review", () => {
  it("removes exact repeats locally and passes distinct candidates to Claude with a constrained schema", async () => {
    const send = vi.fn(async (_url: unknown, init: { body: string }) => {
      const request = JSON.parse(init.body);
      const format = request.output_config.format;
      expect(format.type).toBe("json_schema");
      expect(format.schema.properties.duplicates.items.type).toBe("integer");
      expect(format.schema.properties.duplicates.items.minimum).toBeUndefined();
      expect(JSON.parse(request.messages[0].content[0].text).candidates).toEqual(["First idea", "Paraphrase"]);
      return Response.json({ usage:{ input_tokens:200,output_tokens:20 }, content: [{type:"text",text:'{"duplicates":[1]}'}] });
    });
    vi.stubGlobal("fetch", send);
    const result = await checkQuestionNovelty(["Known   stem", "First idea", "First idea", "Paraphrase"].map(text=>({text})), ["Known stem"], "exam");
    expect(result).toEqual([{text:"First idea"}]);
    expect(send).toHaveBeenCalledTimes(1);
    expect(await checkQuestionNovelty([{text:"Known stem"}],["Known stem"],"exam")).toEqual([]);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
