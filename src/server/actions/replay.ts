"use server";

import { z } from "zod";
import { requireAuth } from "@/server/auth/session";
import { gradeReplay } from "@/server/platform/replay";

export async function scoreReplay(id: string, raw: unknown) {
  const user = await requireAuth();
  const responses = z.array(z.object({
    questionId: z.string().max(128),
    selected: z.array(z.string().max(512)).max(20),
  })).max(1000).parse(raw);
  return gradeReplay(user.id, z.string().max(128).parse(id), responses);
}
