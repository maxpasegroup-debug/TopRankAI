import type { PatternPart } from "./patterns";
import { createHash } from "node:crypto";
import { PREPARATION_MS, type DailyLevel } from "@/shared/daily-workload";

export function sittingKey(targetId:string, day:string, slot:number, start:Date, level:DailyLevel, part:string | PatternPart) {
  return createHash("sha256").update(["official-v2",targetId,day,slot,start.toISOString(),level,typeof part==="string" ? part : JSON.stringify([part.code, part.durationMinutes,part.totalQuestions,part.totalMarks,part.sections,...(part.blocks ? [part.blocks] : [])])].join("/")).digest("hex");
}
export function preparationWindow(start:Date, now:Date) {
  const remaining=start.getTime()-now.getTime();
  return remaining>0 && remaining<=PREPARATION_MS;
}
export const examLevels = {
  BEGINNER:{difficulty:"EASY",instruction:"Use foundational recall, simple examples and a single reasoning step. Avoid traps."},
  INTERMEDIATE:{difficulty:"MEDIUM",instruction:"Test standard application of syllabus concepts in one or two reasoning steps."},
  ADVANCED:{difficulty:"HARD",instruction:"Require multi-step analysis and distinguish plausible alternatives within the syllabus."},
  EXTREME:{difficulty:"HARD",instruction:"Combine several in-syllabus concepts in an unfamiliar scenario requiring expert reasoning. Keep a unique, defensible answer."},
} as const;
