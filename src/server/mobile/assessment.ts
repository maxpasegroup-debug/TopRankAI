import { z } from "zod";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { getURLFromRedirectError } from "next/dist/client/components/redirect";
import { prisma } from "../db";
import { StudyMessage } from "../platform/public-message";
import { discover, missingAssessmentPaper } from "../platform/discovery";
import { GENERAL, itemsOf, resultOf } from "../platform/learning-check";
import { levels, unanswered, promptsFor, answerIndex } from "@/shared/assessment-levels";
import { runOf } from "@/shared/discovery";
import { saveInterview, beginDiscovery, answerDiscovery } from "../actions/discovery";
import type { Book, Data } from "./student";

export async function formAction(action: () => Promise<unknown>) {
  try {
    return await action();
  } catch (e) {
    if (!isRedirectError(e)) throw e;
    const url = new URL(getURLFromRedirectError(e) ?? "/", "https://toprankai.online");
    if (url.searchParams.get("view") === "waiting" || url.searchParams.get("notice") === "bank")
      throw new StudyMessage("EVA is still preparing the reviewed questions. Please try again later.");
    const notice = url.searchParams.get("notice");
    if (notice === "unavailable")
      throw new StudyMessage("There isn’t a fresh reviewed question for this topic yet.");
    if (notice === "invalid") throw new StudyMessage("Check your available minutes and goal.");
    if ((notice && !["result", "started", "saved"].includes(notice)) || url.pathname === "/login")
      throw new StudyMessage("Your session changed. Please refresh this screen.");
  }
}
export function formOf(values: Data) {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) form.set(key, String(value));
  return form;
}
export async function assessment(userId: string, book: Book, op: string, data: Data) {
  const scopes = [GENERAL, ...book.dreams.map((d) => d.code)];
  const requested = op === "assessment" ? data.resume : data.scope;
  if (requested !== undefined && (typeof requested !== "string" || !scopes.includes(requested)))
    throw new StudyMessage("Choose a saved dream or General skills.");
  const pending = !requested && await prisma.learningCheck.findFirst({
    where: { userId, submittedAt: null, scope: { in: scopes } },
    select: { scope: true },
    orderBy: [{ startedAt: "desc" }, { id: "desc" }],
  });
  const selected = typeof requested === "string" ? requested : pending ? pending.scope : undefined;
  let state = await discover(prisma, userId, book, selected ?? book.active?.code ?? GENERAL);
  if (!selected && !state.active && state.scope !== GENERAL && state.brainDate && state.brainDate <= state.today)
    state = await discover(prisma, userId, book, GENERAL);
  const { scope, tier, next, price, profile, active, today } = state;
  const personal = unanswered(tier, true, profile);
  const field =
    personal[0] ?? (scope === GENERAL ? undefined : unanswered(tier, false, profile.exams[scope])[0]);
  const prompt = promptsFor(tier, !!personal.length).find((q) => q[0] === field);
  const cursor = active ? answerIndex(active.answers as number[]) : 0;
  const item = active ? itemsOf(active)[cursor] : null;
  const ready =
    next.day <= today &&
    !missingAssessmentPaper(state.dream) &&
    !(state.dream?.date && today > state.dream.date);
  if (op === "assessment") {
    const result = resultOf(state.completed[0]);
    return {
      scope,
      level: levels[tier].title,
      next,
      ready,
      price,
      missing: missingAssessmentPaper(state.dream),
      result: result
        ? {
            correct: result.correct,
            total: result.total,
            focus: result.focus,
            subjects: result.subjects,
          }
        : null,
      question:
        item && active
          ? {
              id: active.id,
              cursor,
              total: runOf(active)?.target ?? itemsOf(active).length,
              stem: item.stem,
              preview: item.preview,
              topic: item.topic,
              options: item.options,
            }
          : null,
      prompt: !active && ready && prompt ? { field, stem: prompt[1], options: prompt.slice(2) } : null,
    };
  }
  if (data.scope !== scope) throw new StudyMessage("Please reload your current assessment.");
  if (op === "interview" && ready && !active && field && field === data.field) {
    await saveInterview({
      scope: personal.length ? GENERAL : scope,
      field,
      answer: z.string().max(400).parse(data.answer),
      position: 0,
      finish: true,
    });
  } else if (op === "begin" && ready && !field && data.price === price) {
    await formAction(() =>
      beginDiscovery(formOf({ scope, activity: next.activity, cost: price, confirm: "yes" })),
    );
  } else if (op === "answer" && active && data.id === active.id && cursor === data.cursor && item) {
    const choice = z
      .number()
      .int()
      .min(0)
      .max(item.options.length - 1)
      .parse(data.choice);
    const seconds = z.number().positive().parse(data.seconds);
    await formAction(() =>
      answerDiscovery(formOf({ scope, id: active.id, cursor, choice, seconds, intent: "answer" })),
    );
  } else throw new StudyMessage("Your assessment changed. Refresh to continue.");
  return { ok: true };
}
