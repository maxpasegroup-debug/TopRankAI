"use server";
import { requireAuth } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { revalidatePath } from "next/cache";

export async function acknowledgeBonus(){
  const user=await requireAuth();
  await prisma.subscription.updateMany({where:{userId:user.id,loginBonusAt:{not:null},bonusSeenAt:null},data:{bonusSeenAt:new Date()}});
  revalidatePath("/app","layout");
}
