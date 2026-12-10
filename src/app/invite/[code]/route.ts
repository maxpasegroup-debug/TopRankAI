import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/server/db";
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params,
    res = new NextResponse(null, { status: 303, headers: { Location: "/register", "Cache-Control": "private, no-store" } });
  if (
    /^[A-Za-z0-9_-]{20}$/.test(code) &&
    !req.cookies.has("toprank_invite") &&
    (await prisma.memberInvite.findUnique({
      where: { code },
      select: { code: true },
    }))
  )
    res.cookies.set("toprank_invite", code, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.APP_URL?.startsWith("https://") || req.nextUrl.protocol === "https:",
      path: "/",
      maxAge: 30 * 86400,
    });
  return res;
}
