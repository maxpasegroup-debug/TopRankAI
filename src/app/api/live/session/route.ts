import { getCurrentUser } from "@/server/auth/session";

export async function GET(request: Request) {
  const key = process.env.TOPRANK_LIVE_SECRET;
  if (!key || request.headers.get("x-toprank-internal") !== key) return new Response(null, { status: 404 });
  const user = await getCurrentUser();
  if (!user || !["CANDIDATE", "STUDENT"].includes(user.role)) return new Response(null, { status: 401 });
  return Response.json({ id: user.id }, { headers: { "Cache-Control": "private, no-store" } });
}
