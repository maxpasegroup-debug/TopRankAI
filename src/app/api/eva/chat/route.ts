import { z } from "zod";
import { requireAuthOrigin } from "@/server/auth/request-security";
import { getCurrentUser } from "@/server/auth/session";
import { readForm } from "@/server/api/bounded-form";
import { includedChat } from "@/server/ai/eva-policy";
import { BudgetError } from "@/server/ai/eva-spend";
import { conversation } from "@/server/platform/eva-conversation";

export const maxDuration = 60;
const input = z.object({
  requestId: z.uuid(),
  threadId: z.union([z.uuid(), z.literal("history")]),
  examId: z.string().min(1).max(160),
  question: z.string().trim().min(1).max(1000),
});
export async function POST(request: Request) {
  if (!includedChat()) return new Response(null, { status: 404 });
  try {
    requireAuthOrigin(request);
  } catch {
    return new Response(null, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user || !["STUDENT", "CANDIDATE"].includes(user.role))
    return new Response(null, { status: 403 });
  const form = await readForm(request, 16000).catch(() => null);
  const parsed = input.safeParse(form && Object.fromEntries(form));
  if (!parsed.success) return new Response(null, { status: 400 });
  const stop = new AbortController();
  const signal = AbortSignal.any([request.signal, stop.signal]);
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: object) => {
        if (!signal.aborted)
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };
      try {
        await conversation(
          {
            ...parsed.data,
            userId: user.id,
            threadId:
              parsed.data.threadId === "history" ? null : parsed.data.threadId,
          },
          signal,
          (delta) => send({ delta }),
        );
        send({ done: true });
      } catch (error) {
        send({
          error:
            error instanceof BudgetError
              ? error.message
              : "EVA couldn’t finish this reply. No training credits were spent.",
        });
      } finally {
        if (!stop.signal.aborted) controller.close();
      }
    },
    cancel() {
      stop.abort();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "private, no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
