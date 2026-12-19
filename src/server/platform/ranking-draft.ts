import { z } from "zod";
import type { RankDraft } from "@/shared/use-ranking-draft";
import type { WeeklyQuestion } from "@/shared/sunday-exam";

const choice = z.string().min(1).max(160);
export const rankDraftSchema = z.object({
  revision: z.number().int().min(0),
  index: z.number().int().min(0),
  answers: z.record(choice, choice),
});

export function readRankDraft(value: unknown, questions: WeeklyQuestion[]): RankDraft | undefined {
  const draft = rankDraftSchema.safeParse(value);
  if (!draft.success || draft.data.index >= questions.length) return;
  const options = new Map(questions.map(q => [q.id, q.choices]));
  for (const [id, answer] of Object.entries(draft.data.answers))
    if (!options.get(id)?.some(c => c.id === answer)) return;
  return draft.data;
}
