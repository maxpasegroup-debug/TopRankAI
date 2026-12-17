import type { PatternPart } from "./patterns";

type TimedPaper = { configSnapshot: unknown; durationMinutes: number; questionIds: string[] };

export function paperBlocks(snapshot: unknown) {
  const blocks = (snapshot as Pick<PatternPart, "blocks"> | null)?.blocks;
  return Array.isArray(blocks) && blocks.length ? blocks : null;
}

// Anchor each section to the original deadline, including after a refresh.
export function activeBlock(paper: TimedPaper, deadline: Date, now = Date.now()) {
  const blocks = paperBlocks(paper.configSnapshot);
  if (!blocks) return null;
  let start = 0, end = +deadline - paper.durationMinutes * 60_000;
  for (const [i, block] of blocks.entries()) {
    end += block.minutes * 60_000;
    const next = start + block.questions;
    if (now < end || i === blocks.length - 1) return {
      start, next, end, number:i+1, count:blocks.length, final:i+1===blocks.length,
      ids:paper.questionIds.slice(start,next),
    };
    start = next;
  }
  throw new Error("Invalid paper timing");
}

// Earlier answers come only from the server draft.
export function mergeBlock<T extends {questionId:string}>(block: ReturnType<typeof activeBlock>, saved:T[], incoming:T[]) {
  if (!block) return incoming;
  const ids = new Set(block.ids);
  if (incoming.some(a=>!ids.has(a.questionId))) return null;
  return [...saved.filter(a=>!ids.has(a.questionId)),...incoming];
}

export function timingLabel(blocks:NonNullable<PatternPart["blocks"]>) {
  const [first,...next]=blocks;
  if (first && next.length && next.every(b=>b.questions===1 && b.minutes===next[0].minutes))
    return first.minutes+" minutes, then "+next.length+" × "+(next[0].minutes*60)+" seconds";
  return blocks.map(b=>b.minutes).join(" + ")+" minutes";
}

// Adapt within the remaining items of the same response type. Never alter
// section quotas, the set of frozen questions, or an earlier answer.
export function adaptiveOrder(ids:string[],index:number,questions:{id:string;type:string;difficulty:string}[],correct:boolean) {
  const byId=new Map(questions.map(q=>[q.id,q]));
  const current=byId.get(ids[index]), next=byId.get(ids[index+1]);
  if (!current || !next) return ids;
  const levels=["EASY","MEDIUM","HARD"];
  const target=Math.max(0,Math.min(2,levels.indexOf(current.difficulty)+(correct ? 1 : -1)));
  const order=[...ids];
  let best=index+1, distance=Infinity;
  for (let i=best;i<ids.length;i++) {
    const candidate=byId.get(ids[i]);
    if (candidate?.type!==next.type) continue;
    const difference=Math.abs(levels.indexOf(candidate.difficulty)-target);
    if (difference<distance) { distance=difference; best=i; }
  }
  [order[index+1],order[best]]=[order[best],order[index+1]];
  return order;
}
