import { createHash } from "node:crypto";
import { PREPARATION_MINUTES, type DailyLevel } from "@/shared/daily-workload";

export function sittingKey(targetId:string, day:string, slot:number, start:Date, level:DailyLevel, part:string) {
  return createHash("sha256").update([targetId,day,slot,start.toISOString(),level,part].join("/")).digest("hex");
}
export function preparationWindow(start:Date, now:Date) {
  const remaining=start.getTime()-now.getTime();
  return remaining>0 && remaining<=PREPARATION_MINUTES*60000;
}
export const examLevels = {
  BEGINNER:{difficulty:"EASY",instruction:"Use foundational recall, simple examples and a single reasoning step. Avoid traps."},
  INTERMEDIATE:{difficulty:"MEDIUM",instruction:"Test standard application of syllabus concepts in one or two reasoning steps."},
  ADVANCED:{difficulty:"HARD",instruction:"Require multi-step analysis and distinguish plausible alternatives within the syllabus."},
  EXTREME:{difficulty:"HARD",instruction:"Combine several in-syllabus concepts in an unfamiliar scenario requiring expert reasoning. Keep a unique, defensible answer."},
} as const;
