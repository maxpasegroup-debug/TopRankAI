import { canonicalExamCode } from "@/shared/exam-directory";
import type { Prisma } from "@/generated/prisma/client";
import { EXAM_BREAK_MINUTES, examTime, paperCount } from "@/shared/daily-workload";
import { selectedPapers } from "@/shared/paper-choices";
import { localDateKey } from "./utils";
import { examPattern, supportsFullPaper } from "./patterns";

export type DreamSchedule = {
  code: string; name: string; start: number; count: number; gap: number; duration: number;
  rotation?: { durations: number[]; dayOffset: number };
};
type Window = { start: number; end: number };

function dayWindows(exam: DreamSchedule, day: number) {
  const windows: Window[] = [];
  const rotation = exam.rotation;
  let start = exam.start;
  for (let slot = 0; slot < exam.count && start < 1440; slot++) {
    const duration = rotation ? rotation.durations[(Math.max(0,rotation.dayOffset+day)+slot) % rotation.durations.length] : exam.duration;
    if (duration <= 0) break;
    windows.push({start, end: start+duration});
    start += duration+exam.gap;
  }
  return windows;
}

function commonCycle(a: number, b: number) {
  let left=a, right=b;
  while (right) [left,right] = [right, left%right];
  return a*b/left;
}

function windowsIncludingCarry(exam: DreamSchedule, day: number) {
  return [...dayWindows(exam,day-1).filter(w=>w.end>1440).map(w=>({start:0,end:w.end-1440})), ...dayWindows(exam,day)];
}

export function scheduleConflict(schedules:DreamSchedule[], changed?:Set<string>) {
  for (const [i,a] of schedules.entries()) for (const b of schedules.slice(i+1)) {
    if (a.code===b.code || changed && !changed.has(a.code) && !changed.has(b.code)) continue;
    const cycle=commonCycle(a.rotation?.durations.length ?? 1,b.rotation?.durations.length ?? 1);
    for (let day=0; day<=cycle; day++) {
      const left=windowsIncludingCarry(a,day), right=windowsIncludingCarry(b,day);
      let j=0;
      for (const w of left) {
        while (j<right.length && right[j].end<=w.start) j++;
        if (j<right.length && right[j].start<w.end)
          return a.name+" and "+b.name+" overlap at "+examTime(Math.max(w.start,right[j].start))+". Choose a different start time or paper gap.";
      }
    }
  }
  return null;
}
export async function savedScheduleConflict(tx:Prisma.TransactionClient,userId:string,changed?:Set<string>, proposed?:{targetId:string;count:number;startMinutes:number}) {
  const targets=await tx.candidateExamTarget.findMany({where:{userId,active:true,exam:{active:true}},
    include:{user:{select:{dreams:{where:{waitingForResult:true,archived:false},select:{code:true}}}},exam:{select:{name:true,code:true,configuration:{select:{sections:true}}}}}});
  const today = Date.parse(localDateKey(new Date()));
  const schedules=targets.filter(t=>!t.user?.dreams.some(d=>d.code===canonicalExamCode(t.exam.code))).map(t=>{
    const parts=selectedPapers(t.exam.code,examPattern(t.exam.code, t.exam.configuration?.sections)?.parts ?? [],{partCodes:t.examParts.length?t.examParts:undefined,partCode:t.examPart ?? undefined});
    const duration=Math.max(0,...parts.filter(p=>supportsFullPaper(p,t.exam.code)).map(p=>p.durationMinutes));
    const edit=proposed?.targetId===t.id ? proposed : null;
    return {code:t.exam.code,name:t.exam.name,start:edit?.startMinutes ?? t.dailyStartMinutes,gap:t.paperGapMinutes ?? EXAM_BREAK_MINUTES,count:edit?.count ?? paperCount(t.preparationLevel,t.dailyPaperCount),duration,
      rotation:duration && parts.length>1 ? {durations:parts.map(p=>p.durationMinutes),dayOffset:Math.floor((today-Date.parse(localDateKey(t.createdAt)))/86400000)} : undefined};
  });
  const editedTarget = proposed && targets.find(t => t.id === proposed.targetId);
  return scheduleConflict(schedules, changed ?? (editedTarget ? new Set([editedTarget.exam.code]) : undefined));
}
