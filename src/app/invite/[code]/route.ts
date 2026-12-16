import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/server/db";
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const invite = /^[A-Za-z0-9_-]{20}$/.test(code) && await prisma.memberInvite.findUnique({where:{code},select:{code:true}});
  return new NextResponse(null, { status:303, headers:{
    Location: invite ? "/register?invite=" + invite.code : "/register", "Cache-Control":"private, no-store",
  }});
}
