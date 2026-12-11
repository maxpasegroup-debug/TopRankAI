import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { generateStructured } from "@/server/ai/providers";

vi.mock("@/server/env", () => ({ getEnv: () => ({ OPENAI_API_KEY: "test", OPENAI_MODEL: "test", AI_FEATURES_ENABLED: "true" }) }));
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
