import { readBoundedJson } from "@/server/api/json-body";
import { ApiError } from "@/server/api/errors";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth/session";
import { requireAuthOrigin } from "@/server/auth/request-security";
import { prisma } from "@/server/db";
import { hasBrainPro } from "@/server/platform/pro";
import { getAudioPass } from "@/server/platform/audio-pass";
import { localDateKey } from "@/server/platform/utils";

const progress = z.object({seconds:z.number().int().min(0).max(86400), ended:z.boolean()}).strict();
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}) {
  try { requireAuthOrigin(request); } catch { return new Response(null,{status:403}); }
  const user=await getCurrentUser();
  if (!user || !["STUDENT","CANDIDATE"].includes(user.role) || !await hasBrainPro(user.id) || !await getAudioPass(user.id)) return new Response(null,{status:403});
  let body:unknown;
  try { body=await readBoundedJson(request,1024); } catch(error) {
    if (error instanceof ApiError) return new Response(null,{status:error.status});
    throw error;
  }
  const parsed=progress.safeParse(body);
  if(!parsed.success) return new Response(null,{status:400});
  const {id}=await params;
  const track=await prisma.studioRecording.findFirst({where:{id,published:true,url:{startsWith:"r2:"}},select:{seconds:true}});
  if(!track) return new Response(null,{status:404});
  const now=new Date();
  const position=Math.min(parsed.data.seconds,track.seconds || 86400);
  const fields={position:parsed.data.ended ? 0 : position,lastPlayedAt:now,...(parsed.data.ended ? {completedAt:now} : {})};
  await prisma.audioSession.upsert({where:{userId_recordingId:{userId:user.id,recordingId:id}},
    create:{userId:user.id,recordingId:id,unlockedDay:localDateKey(now),...fields},update:fields});
  return new Response(null,{status:204});
}
