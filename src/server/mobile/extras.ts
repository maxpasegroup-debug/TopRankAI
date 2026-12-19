import { z } from "zod";
import { prisma } from "../db";
import { canonicalExamCode } from "@/shared/exam-directory";
import { goalTitle } from "@/shared/studio-plan";
import { requiredPapers, singlePaperChoice, choiceLabel } from "@/shared/paper-choices";
import { activityPrices } from "@/shared/activity-prices";
import { sundayWindow, type MarkedWeeklyQuestion } from "@/shared/sunday-exam";
import {
  availableWeeklyPaper,
  rankingAdmission,
  rankingStartTime,
  weeklyBoard,
} from "../platform/weekly-exam";
import { readRankDraft, rankDraftSchema } from "../platform/ranking-draft";
import { openSunday, saveSundayDraft, submitSunday } from "../actions/weekly-exam";
import { saveDream } from "../actions/studio-dreams";
import { StudyMessage } from "../platform/public-message";
import { formAction, formOf } from "./assessment";
import type { Book, Data } from "./student";

export async function extras(userId: string, book: Book, op: string, data: Data) {
  if (op === "catalogue")
    return {
      options: book.options.map((e) => {
        const code = canonicalExamCode(e.code),
          dream = book.dreams.find((d) => d.code === code);
        return {
          code,
          name: e.name,
          short: e.shortName,
          suggestedGoal: goalTitle(e.category, e.shortName || e.name).slice(0, 120),
          required: requiredPapers(code, e.parts),
          single: singlePaperChoice(code),
          label: choiceLabel(code),
          parts: e.parts.map((p) => ({ code: p.code, name: p.name })),
          selected: dream?.target?.parts.map((p) => p.code),
          start: dream?.target?.dailyStartMinutes ?? dream?.plan?.preferredStartMinutes,
          papers: dream?.target?.papersPerDay ?? dream?.plan?.preferredPapers,
        };
      }),
    };
  if (op === "saveDream") {
    const { parts, ...values } = z
      .object({
        code: z.string().max(160),
        title: z.string().max(120),
        date: z.iso.date(),
        level: z.string().max(32),
        start: z.number().int(),
        papers: z.number().int(),
        parts: z.array(z.string().max(100)).max(80),
      })
      .parse(data);
    const form = formOf({ ...values, focus: "yes" });
    parts.forEach((p) => form.append("part", p));
    const problem = await saveDream("", form);
    if (problem) throw new StudyMessage(problem);
    return { ok: true };
  }
  const { latest: day, next } = sundayWindow();
  if (op === "saveRanking") return saveSundayDraft(z.iso.date().parse(data.day), rankDraftSchema.parse(data));
  if (op === "submitRanking") {
    const result = await submitSunday(
      z.iso.date().parse(data.day),
      z.record(z.string(), z.string()).parse(data.answers),
      z.number().int().min(0).default(0).parse(data.revision),
    );
    if (!result.ok) throw new StudyMessage(result.message);
    return { ok: true };
  }
  if (op === "startRanking") {
    if (data.day !== day || data.cost !== activityPrices.exam)
      throw new StudyMessage("Refresh My Rank for this week’s test.");
    const message = await formAction(() => openSunday("", formOf({ day })));
    if (typeof message === "string" && message) throw new StudyMessage(message);
  }
  const [board, paper, entry] = await Promise.all([
    weeklyBoard(day, userId),
    availableWeeklyPaper(day),
    prisma.activityCharge.findFirst({
      where: rankingAdmission(userId, day),
      orderBy: { operation: "asc" },
    }),
  ]);
  const start = rankingStartTime(entry, day);
  const questions =
    start && !board.rank && paper
      ? (paper.questions as unknown as MarkedWeeklyQuestion[]).map((q) => ({
          id: q.id,
          text: q.text,
          choices: q.choices.map(({ id, text }) => ({ id, text })),
        }))
      : null;
  return {
    day,
    next,
    available: !!paper,
    cost: activityPrices.exam,
    questions,
    elapsed: start ? Math.max(0, Math.floor((Date.now() - +start) / 1000)) : 0,
    draft: questions ? readRankDraft(entry?.rankingDraft, questions) : undefined,
    rank: board.rank,
    score: board.score,
    participants: board.participants,
    leaders: board.rows
      .slice(0, 10)
      .map(({ name, rank, score }) => ({ name: name.split(" ")[0], rank, score })),
  };
}
