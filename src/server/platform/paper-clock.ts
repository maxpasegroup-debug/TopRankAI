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
