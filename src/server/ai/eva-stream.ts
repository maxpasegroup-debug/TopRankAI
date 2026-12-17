import { prisma } from "@/server/db";
import { getEnv } from "@/server/env";
import {
  advanced,
  economy,
  maximumCost,
  MICRO,
  tokenCost,
  type Tokens,
} from "./eva-policy";
import {
  BudgetError,
  currentPolicy,
  reserveSpend,
  settleSpend,
  type Scope,
} from "./eva-spend";

type Emit = (delta: string) => void;
type Reading = { usage?: Tokens; reason?: string };
export async function readClaudeStream(
  body: ReadableStream<Uint8Array>,
  emit: Emit,
  meter: Reading,
) {
  const reader = body.getReader(),
    decoder = new TextDecoder();
  let buffer = "",
    answer = "",
    ended = false;
  let input: number | undefined,
    output: number | undefined,
    cached = 0,
    written = 0;
  try {
    while (!ended) {
      const chunk = await reader.read();
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop()!;
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const event = JSON.parse(line.slice(5));
        if (event.type === "error") throw new Error("Interrupted stream");
        if (event.type === "message_start" || event.type === "message_delta") {
          const usage = event.message?.usage ?? event.usage;
          input = usage?.input_tokens ?? input;
          cached = usage?.cache_read_input_tokens ?? cached;
          written = usage?.cache_creation_input_tokens ?? written;
          if (event.type === "message_delta") {
            output = usage?.output_tokens ?? output;
            meter.reason = event.delta?.stop_reason ?? meter.reason;
          }
        }
        if (
          event.type === "content_block_delta" &&
          event.delta.type === "text_delta"
        ) {
          answer += event.delta.text;
          emit(event.delta.text);
        }
        if (event.type === "message_stop") {
          ended = true;
          break;
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
  if (ended && input !== undefined && output !== undefined)
    meter.usage = { input: input + cached + written, cached, written, output };
  if (!meter.usage || !answer.trim() || meter.reason !== "end_turn")
    throw new Error("Incomplete response");
  return answer.trim();
}

export async function streamEva(
  scope: Scope,
  system: string,
  prompt: string,
  signal: AbortSignal,
  emit: Emit,
) {
  const env = getEnv();
  if (!env.ANTHROPIC_API_KEY || env.AI_FEATURES_ENABLED === "false")
    throw new BudgetError(
      "EVA is offline right now. Your credits haven’t changed.",
    );
  const policy = await currentPolicy();
  const output =
    scope.category === "chat"
      ? 1200
      : scope.operation === "eva_analysis"
        ? 1080
        : scope.operation === "eva_solve" ? 800 : 1600;
  const payload = (model: string) =>
    JSON.stringify({
      model,
      stream: true,
      output_config: { effort: "low" },
      max_tokens: output,
      system: [
        {
          type: "text",
          text: system,
          ...(system.length >= 1500
            ? { cache_control: { type: "ephemeral" } }
            : {}),
        },
      ],
      messages: [{ role: "user", content: prompt }],
    });
  const complex =
    scope.operation === "eva_solve" || scope.operation === "eva_analysis";
  const model =
    complex &&
    policy.routing === "adaptive" &&
    maximumCost(advanced, payload(advanced), output, policy.fx) <=
      (scope.credits ?? 0) * MICRO
      ? advanced
      : economy;
  const body = payload(model);
  const hold = await reserveSpend({
    ...scope,
    provider: "anthropic",
    model,
    payload: body,
    output,
  });
  const started = Date.now(),
    meter: Reading = {};
  let success = false,
    chars = 0;
  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body,
      cache: "no-store",
      signal: AbortSignal.any([signal, AbortSignal.timeout(45000)]),
    });
    if (!response.ok || !response.body)
      throw new Error("EVA provider unavailable");
    const answer = await readClaudeStream(
      response.body,
      (delta) => {
        chars += delta.length;
        emit(delta);
      },
      meter,
    );
    signal.throwIfAborted();
    success = true;
    return answer;
  } finally {
    const u = meter.usage;
    await settleSpend(hold, u, success);
    await prisma.aIUsageLog
      .create({
        data: {
          userId: scope.userId,
          operation: scope.operation,
          provider: "anthropic",
          model,
          success,
          latencyMs: Date.now() - started,
          promptChars: prompt.length,
          responseChars: chars,
          inputTokens: u?.input,
          outputTokens: u?.output,
          cachedTokens: u?.cached,
          estimatedUsd: u ? tokenCost(model, u, 100) / 100_000_000 : null,
          error: success ? null : "Interrupted or incomplete stream",
        },
      })
      .catch(() => {
        /* AiSpend remains authoritative. */
      });
  }
}
