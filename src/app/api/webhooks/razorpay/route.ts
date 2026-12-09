import { validWebhook } from "@/server/platform/razorpay";
import { handleRazorpayEvent } from "@/server/platform/razorpay-events";

export async function POST(request: Request) {
  const signature = request.headers.get("x-razorpay-signature");
  if (!signature || !request.body) return new Response(null, { status: 400 });
  const reader = request.body.getReader(),
    chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 256 * 1024) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const raw = Buffer.concat(chunks);
  if (!validWebhook(raw, signature)) return new Response(null, { status: 401 });
  try {
    await handleRazorpayEvent(JSON.parse(raw.toString("utf8")));
    return Response.json({ received: true });
  } catch {
    // A non-2xx response lets Razorpay retry a transient database or provider failure.
    return Response.json({ received: false }, { status: 503 });
  }
}
