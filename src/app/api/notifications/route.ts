import { getCurrentUser } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { markNotificationRead } from "@/server/platform/notifications";
import { notificationDestination } from "@/shared/notification-destination";

import { hasPro } from "@/server/platform/pro";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  const [unread, latest, paid, achievements] = await Promise.all([
    prisma.notification.count({ where: { dismissedAt: null, userId: user.id, readAt: null } }),
    prisma.notification.findFirst({ where: { dismissedAt: null, userId: user.id }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: { id: true, readAt: true } }),
    hasPro(user.id),
    prisma.notification.findMany({
      where: { dismissedAt: null, userId:user.id, type:"ACHIEVEMENT", readAt:null, createdAt:{ gte:new Date(Date.now()-120_000) } },
      orderBy: [{ createdAt:"desc" }, { id:"desc" }], take:16, select: { id:true,title:true,body:true },
    }),
  ]);
  return Response.json({ paid, unread, achievements, latest: latest?.id, newUnread: latest?.readAt === null }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site" || !request.headers.get("content-type")?.includes("application/json"))
    return new Response(null, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  const input = await request.json().catch(() => null);
  if (typeof input?.id !== "string" || input.id.length > 150) return new Response(null, { status: 400 });
  const notice = await prisma.notification.findFirst({ where: { dismissedAt: null, userId: user.id, id: input.id }, select: { href: true } });
  if (!notice) return new Response(null, { status: 404 });
  await markNotificationRead(user.id, input.id);
  const href = notificationDestination(notice.href);
  return Response.json({ href }, { headers: { "Cache-Control": "no-store" } });
}
