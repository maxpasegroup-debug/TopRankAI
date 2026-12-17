import { getCurrentUser } from "@/server/auth/session";
import { prisma } from "@/server/db";

export async function GET(_request:Request, {params}:{params:Promise<{id:string}>}) {
  const user=await getCurrentUser();
  if (!user) return new Response(null,{status:401});
  const {id}=await params;
  const image=await prisma.examDrawing.findFirst({where:{id,attempt:{userId:user.id}},select:{png:true}});
  if (!image) return new Response(null,{status:404});
  return new Response(new Uint8Array(image.png),{headers:{
    "Content-Type":"image/png","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff",
  }});
}
