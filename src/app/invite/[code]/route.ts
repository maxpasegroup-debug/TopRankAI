import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/server/db";
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params,
    res = NextResponse.redirect(new URL("/register", req.url));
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
      secure: req.nextUrl.protocol === "https:",
      path: "/",
      maxAge: 30 * 86400,
    });
  return res;
}
