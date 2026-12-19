import { useEffect, useRef, useState } from "react";

export type RankAnswers = Record<string, string>;
export type RankDraft = { index: number; answers: RankAnswers; revision: number };
export type RankSaved = { ok: true; revision: number } | { ok: false; message: string };
export const emptyRankDraft: RankDraft = { index: 0, answers: {}, revision: 0 };

// Serialize edits across slow connections. Only the most recent queued snapshot matters.
export function useRankingDraft(
  draft: RankDraft = emptyRankDraft,
  save: (snapshot: RankDraft) => Promise<RankSaved>,
) {
  const [local, set] = useState(draft);
  const [saving, pending] = useState(false);
  const [error, report] = useState("");
  const revision = useRef(draft.revision);
  const seq = useRef(0);
  const failed = useRef(false);
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    if (!saving && draft.revision > revision.current) {
      revision.current = draft.revision;
      set(draft);
      failed.current = false;
      report("");
    }
  }, [draft, saving]);
  function change(index: number, answers: RankAnswers) {
    if (failed.current) return;
    const ticket = ++seq.current;
    set({ index, answers, revision: revision.current });
    pending(true);
    queue.current = queue.current.then(async () => {
      if (failed.current || seq.current !== ticket) return;
      try {
        const result = await save({ index, answers, revision: revision.current });
        if (result.ok) revision.current = result.revision;
        else {
          failed.current = true;
          report(result.message);
        }
      } catch {
        failed.current = true;
        report("Couldn’t sync. Check your connection and retry before switching devices.");
      }
    }).finally(() => { if (seq.current === ticket) pending(false); });
  }
  function retry() {
    failed.current = false;
    report("");
    change(local.index, local.answers);
  }
  async function flush() {
    await queue.current;
    return failed.current ? null : revision.current;
  }
  return { index: local.index, answers: local.answers, change, saving, error, retry, flush };
}
