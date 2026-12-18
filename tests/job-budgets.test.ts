import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  defaults,
  policySchema,
  authorModel,
  economy,
  maximumCost,
} from "@/server/ai/eva-policy";
import { examPattern } from "@/server/platform/patterns";
import { failureLabel } from "@/server/admin/ai-failures";
import {
  matchesLanguage,
  regionalLanguage,
} from "@/server/platform/eva-inventory";
const mocks = vi.hoisted(() => ({
  reserve: vi.fn(),
  settle: vi.fn(),
  log: vi.fn(),
}));
vi.mock("@/server/ai/job-spend", () => ({ reserveJob: mocks.reserve }));
vi.mock("@/server/ai/eva-spend", () => ({
  settleSpend: mocks.settle,
  BudgetError: class extends Error {},
}));
vi.mock("@/server/db", () => ({
  prisma: { aIUsageLog: { create: mocks.log } },
}));
vi.mock("@/server/env", () => ({
  getEnv: () => ({ OPENAI_API_KEY: "unit", ANTHROPIC_API_KEY: "unit" }),
}));
import { BudgetError } from "@/server/ai/eva-spend";
import { generateStructured } from "@/server/ai/providers";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
const request = {
  operation: "daily_exam_questions",
  system: "test",
  prompt: "exam",
  schema: z.object({ value: z.number() }),
  maxOutputTokens: 7000,
};
describe("AI background budgets", () => {
  it("upgrades older saved policies and enforces the shared ceiling", () => {
    const { shared, ...old } = defaults;
    expect(policySchema.parse(old).shared).toBe(500);
    expect(policySchema.safeParse({ ...old, shared: 501 }).success).toBe(false);
    expect(policySchema.parse({ ...old, shared: 0 }).shared).toBe(0);
    expect(maximumCost(authorModel, "a", 8500, 120)).toBeGreaterThan(510000);
  });
  it("does not start a paid request when the hold fails", async () => {
    const send = vi.fn();
    vi.stubGlobal("fetch", send);
    mocks.reserve.mockRejectedValueOnce(Error("private database error"));
    await expect(generateStructured(request)).rejects.toThrow("Unable to reserve the provider budget.");
    mocks.reserve.mockRejectedValueOnce(new BudgetError("cap"));
    await expect(generateStructured(request)).rejects.toThrow("cap");
    expect(send).not.toHaveBeenCalled();
    expect(mocks.log).not.toHaveBeenCalled();
  });
  it("includes reasoning in the reservation and retains billed tokens on truncation", async () => {
    mocks.reserve.mockResolvedValueOnce({ id: "held" });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          status: "incomplete",
          output: [],
          usage: { input_tokens: 51, output_tokens: 8500 },
        }),
      ),
    );
    expect(await generateStructured(request)).toMatchObject({
      ok: false,
      message: "Output token limit reached",
    });
    expect(mocks.reserve).toHaveBeenCalledWith(
      expect.objectContaining({ model: authorModel, output: 8500 }),
    );
    expect(mocks.settle).toHaveBeenCalledWith(
      { id: "held" },
      { input: 51, output: 8500, cached: 0 },
      false,
    );
  });
  it("holds missing usage and records a safe failure without the provider message", async () => {
    mocks.reserve.mockResolvedValueOnce({ id: "review" });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          {
            error: {
              code: "invalid_request_error",
              param: "model",
              message: "private content",
            },
          },
          { status: 400 },
        ),
      ),
    );
    const result = await generateStructured({
      ...request,
      role: "review",
      operation: "answer_review_openai",
    });
    expect(result).toMatchObject({
      ok: false,
      message: "anthropic HTTP 400 invalid_request_error model",
    });
    expect(mocks.reserve).toHaveBeenCalledWith(
      expect.objectContaining({ model: economy }),
    );
    expect(mocks.settle).toHaveBeenCalledWith(
      { id: "review" },
      undefined,
      false,
    );
    expect(failureLabel("untrusted private content")).toBe(
      "Cause not recorded",
    );
    expect(failureLabel("HTTP 400 invalid_request_error model")).toContain(
      "model",
    );
  });
  it("bounds the tools in a research request", async () => {
    mocks.reserve.mockResolvedValueOnce({ id: "research" });
    const send = vi.fn(async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      expect(body.max_tool_calls).toBe(1);
      expect(body.text).toBeUndefined();
      return Response.json({
        output: [{ content: [{ type: "output_text", text: '{"value":1}' }] }],
        usage: { input_tokens: 105, output_tokens: 8 },
      });
    });
    vi.stubGlobal("fetch", send);
    expect(
      await generateStructured({
        ...request,
        operation: "official_syllabus_lookup",
        officialSearchDomain: "example.org",
      }),
    ).toMatchObject({ ok: true });
    expect(mocks.reserve).toHaveBeenCalledWith(
      expect.objectContaining({ search: true }),
    );
  });
  it("keeps the two AISSEE classes separate when subjects and marks overlap", () => {
    const [junior, senior] = examPattern("AISSEE", null)!.parts;
    const names = new Set(junior.sections.map(section => section.name));
    expect(senior.sections.some(section => names.has(section.name))).toBe(false);
  });
  it("requires the regional language in both stems and choices", () => {
    expect(regionalLanguage("ta")).toBe("Tamil");
    expect(regionalLanguage("kn")).toBe("Kannada");
    expect(matchesLanguage(regionalLanguage(null), "മലയാളം", ["ഭാഷ"])).toBe(
      true,
    );
    expect(matchesLanguage("Malayalam", "മലയാളം", ["English"])).toBe(false);
    expect(matchesLanguage("Tamil", "മലയാളം", ["ഭാഷ"])).toBe(false);
  });
});
