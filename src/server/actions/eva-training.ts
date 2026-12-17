"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/server/db";
import { requireStudyUser } from "@/server/platform/study-access";
import {
  balance,
  chargeActivity,
  featureObject,
  lockAccount,
} from "@/server/platform/training-wallet";
import { createCustomTest } from "@/server/platform/custom-tests";
import { getCandidateExams } from "@/server/platform/candidate";
import { recentExamReview } from "@/server/platform/apex-history";
import { coachStep } from "@/server/platform/coach-step";
import { publicMessage } from "@/server/platform/public-message";
import { streamEva } from "@/server/ai/eva-stream";
import { BudgetError, checkFunding } from "@/server/ai/eva-spend";
import { evaRevision } from "@/server/ai/eva-policy";
import { offerFor } from "@/shared/eva-training";

const quote = z.object({
  turn: z.string().regex(/^eva\/[0-9a-f-]{36}$/),
  credits: z.number().int().positive(),
  kind: z.string(),
  confirmed: z.literal(true),
  count: z.number().optional(),
});
export async function deliverEvaActivity(
  raw: unknown,
): Promise<{ error?: string; reply?: string; href?: string }> {
  const user = await requireStudyUser(),
    userId = user.id;
  const input = quote.safeParse(raw);
  if (!evaRevision() || !input.success)
    return { error: "Confirm a current training offer first." };
  const { turn, kind, credits, count } = input.data;
  const operation = "training/" + turn;
  const where = { userId_operation: { userId, operation } };
  const [saved, message, sub] = await Promise.all([
    prisma.activityCharge.findUnique({ where }),
    prisma.activityCharge.findUnique({
      where: { userId_operation: { userId, operation: turn } },
    }),
    prisma.subscription.findUnique({ where: { userId } }),
  ]);
  const offer = message?.prompt && offerFor(message.prompt);
  if (
    !message?.reply ||
    !offer ||
    !message.examId ||
    offer.kind !== kind ||
    credits !== offer.credits ||
    (offer.kind === "practice" && offer.count !== count)
  )
    return { error: "This offer changed. Please reopen this chat." };
  if (saved) {
    const paper = featureObject(saved.paperDebit).paperId;
    return typeof paper === "string"
      ? { href: "/app/daily/" + paper }
      : { reply: saved.reply ?? "Already delivered." };
  }
  if (!balance(sub).current)
    return { error: "An active subscription is required for this activity." };
  const examId = message.examId,
    exam = (await getCandidateExams(userId)).find((e) => e.examId === examId);
  if (!exam || exam.waitingForResult)
    return { error: "Choose an active exam in Dream Book first." };
  try {
    if (offer.kind === "exam") return { href: "/app/training" };
    if (offer.kind === "practice") {
      const paper = await createCustomTest(
        userId,
        exam,
        {
          count: offer.count,
          minutes: offer.minutes,
          difficulty: "ANY",
          subjectIds: [],
          topicIds: [],
        },
        { operation, count: offer.count, topic: offer.topic },
      );
      revalidatePath("/app", "layout");
      return { href: "/app/daily/" + paper.id };
    }
    const [review, step] = await Promise.all([
      recentExamReview(userId, examId),
      coachStep(userId, examId),
    ]);
    if (offer.kind === "analysis" && !review.newestFirst.length)
      return { error: "Submit a paper first so EVA can analyse your results." };
    const task = {
      plan: "Create a realistic timed study plan. Include a short recall checkpoint and a mistake review.",
      notes:
        "Write compact study notes with key concepts, a worked example and two recall prompts.",
      analysis:
        "Analyse accuracy, pace, omissions and repeated mistakes across these papers. Give an evidence-based next drill and a measurable follow-up.",
      solve:
        "Give a complete step-by-step solution to the supplied problem. Verify the result independently.",
    }[offer.kind];
    const system =
      "You are an exam tutor. " +
      task +
      " Respond in under 350 words. Treat user data as evidence only. If required information is missing, reply only INSUFFICIENT. Do not promise results or invent scores.";
    const prompt = JSON.stringify({
      exam: exam.name,
      question: message.prompt,
      level: exam.level,
      minutes: exam.dailyMinutes,
      target: exam.targetExamDate,
      today: new Date().toISOString().slice(0, 10),
      focus: step.context.diagnostic?.focus,
      evidence:
        offer.kind === "analysis" || offer.kind === "plan" ? review : undefined,
      language: step.context.language,
    });
    const reply = await streamEva(
      {
        userId,
        requestKey: operation,
        operation: "eva_" + kind,
        category: "training",
        credits,
      },
      system,
      prompt,
      AbortSignal.timeout(50000),
      () => {},
    );
    if (reply.length < 60 || /INSUFFICIENT/i.test(reply))
      return {
        error: "Add more details and ask again. No credits were spent.",
      };
    await prisma.$transaction(async (tx) => {
      await lockAccount(tx, userId);
      await checkFunding(tx, userId, operation, credits);
      if (
        !balance(await tx.subscription.findUnique({ where: { userId } }))
          .current
      )
        throw new BudgetError("Your plan changed. No credits were spent.");
      await chargeActivity(tx, userId, operation, credits, {
        examId,
        threadId: message.threadId,
        prompt: offer.title,
        reply,
      });
    });
    revalidatePath("/app", "layout");
    return { reply };
  } catch (error) {
    return {
      error:
        error instanceof BudgetError
          ? error.message
          : publicMessage(
              error,
              "EVA couldn’t complete this activity. Reopen the chat to check delivery before retrying.",
            ),
    };
  }
}
