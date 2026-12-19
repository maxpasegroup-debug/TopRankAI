import { z } from "zod";
import { prisma } from "../db";
import { getTrainingSessions, prepareFocusExam } from "../platform/studio-training";
import {
  getAttemptPaper,
  getAttemptResult,
  startDailyExam,
  submitDailyExam,
  ensureDailyExam,
} from "../platform/daily-exam";
import { purchasePaper } from "../platform/paper-preparation";
import { savePaperDraft } from "../actions/platform";
import { advanceAdaptiveItem } from "../actions/adaptive-paper";
import { paperPrice } from "../platform/eva-inventory";
import { featureObject } from "../platform/training-wallet";
import { activeBlock } from "../platform/paper-clock";
import { attemptAnswerSchema } from "../platform/validation";
import { StudyMessage } from "../platform/public-message";
import type { Data, Book } from "./student";

const count = z.number().int().nonnegative();
const id = z.string().min(1).max(160);
export async function training(userId: string, book: Book, op: string, data: Data) {
  const target = book.active?.target;
  if (op === "training") return { sessions: target ? await getTrainingSessions(userId, target) : [] };
  if (op === "open" && target) {
    const session = (await getTrainingSessions(userId, target)).find((s) => s.kind === data.kind);
    if (!session || book.active?.code !== data.code)
      throw new StudyMessage("Refresh your current training.");
    const quote = session.purchase;
    if (quote && quote.key === data.key && quote.cost === data.cost) {
      await purchasePaper(userId, target, quote.slot, quote.day, quote.key, quote.cost, quote.reviewed);
      return { preparing: true };
    }
    if (session.href) return { id: session.href.split("/")[3] };
    if (session.status === "Ready") {
      if (session.kind === "daily" && session.slot !== undefined) {
        const paper = await ensureDailyExam(userId, target, session.slot);
        if (paper) return { id: paper.id };
      } else if (session.kind !== "daily" && session.sourceId) {
        return { id: await prepareFocusExam(userId, target, session.kind, session.sourceId) };
      }
    }
    throw new StudyMessage("Refresh Training Arena to see the current session and cost.");
  }
  if (op === "advance") {
    const ok = await advanceAdaptiveItem(
      id.parse(data.attempt),
      id.parse(data.questionId),
      count.parse(data.revision),
    );
    if (!ok) throw new StudyMessage("Refresh your timed section before continuing.");
    return { ok: true };
  }
  if (op === "save") {
    const result = await savePaperDraft(
      id.parse(data.attempt),
      count.parse(data.revision),
      count.parse(data.index),
      data.answers,
    );
    if (!result.ok) throw new StudyMessage(result.message);
    return { revision: result.revision };
  }
  if (op === "submit") {
    await submitDailyExam(userId, id.parse(data.attempt), data.answers, count.parse(data.revision));
    return { ok: true };
  }
  if (op !== "paper" && op !== "start") throw new StudyMessage("This activity is unavailable.");
  const paperId = id.parse(data.id);
  if (op === "start") await startDailyExam(userId, paperId, count.parse(data.cost));
  const current = await getAttemptPaper(userId, paperId);
  const { state, dailyExam } = current;
  const title = dailyExam.title;
  if (current.state === "SUBMITTED") {
    const { review, accuracyLine, scoreLine, attempt } = await getAttemptResult(userId, current.attemptId);
    return { state, title, review, accuracyLine, scoreLine, attempt: current.attemptId, feedback: attempt?.aiFeedback, elapsed: attempt?.timeTakenSeconds, negative: attempt?.negativeMarks };
  }
  if (current.state === "NOT_STARTED") {
    const cost =
      featureObject(dailyExam.configSnapshot).preparationPaid === true
        ? 0
        : paperPrice(dailyExam.questionIds.length);
    const drawing = await prisma.question.count({
      where: { id: { in: dailyExam.questionIds }, type: "DRAWING" },
    });
    return {
      state,
      title,
      cost,
      minutes: dailyExam.durationMinutes,
      total: dailyExam.questionIds.length,
      drawing: !!drawing,
    };
  }
  const { attempt, paper } = current;
  const block = activeBlock(dailyExam, attempt.deadline);
  const questions = block ? paper.slice(block.start, block.next) : paper;
  const answers = attemptAnswerSchema
    .parse(attempt.draftAnswers)
    .filter((a) => !block || block.ids.includes(a.questionId));
  return {
    state,
    title,
    questions,
    answers,
    attempt: attempt.id,
    revision: attempt.draftRevision,
    index: Math.max(0, Math.min(questions.length - 1, attempt.draftIndex - (block?.start ?? 0))),
    seconds: Math.max(0, Math.floor(((block?.end ?? +attempt.deadline) - Date.now()) / 1000)),
    adaptive: dailyExam.exam.code === "NATA" && block?.ids.length === 1,
    block: block?.number,
    final: block?.final ?? true,
  };
}
