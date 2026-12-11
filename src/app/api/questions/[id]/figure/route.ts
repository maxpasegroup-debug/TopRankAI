import { getCurrentUser } from "@/server/auth/session";
import { prisma } from "@/server/db";

export async function GET(_request:Request, {params}:{params:Promise<{id:string}>}) {
  const user = await getCurrentUser();
  if (!user) return new Response(null,{status:401});
  const {id} = await params;
  if (user.role !== "PLATFORM_ADMIN") {
    const attempt = await prisma.examAttempt.findFirst({where:{userId:user.id,dailyExam:{questionIds:{has:id}}},select:{id:true}});
    if (!attempt) return new Response(null,{status:404});
  }
  const figure = await prisma.questionFigure.findUnique({where:{questionId:id},select:{png:true}});
  if (!figure) return new Response(null,{status:404});
  return new Response(new Uint8Array(figure.png),{headers:{"Content-Type":"image/png","Cache-Control":"private, max-age=300","X-Content-Type-Options":"nosniff"}});
}
