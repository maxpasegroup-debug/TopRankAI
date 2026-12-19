import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/server/db";
import type { AuthUser } from "@/server/auth/session";
import { getDreamBook } from "../platform/studio-dreams";
import { balance, featureObject } from "../platform/training-wallet";
import { memberInvite, rewardsWallet } from "../platform/studio-rewards";
import { dashboardRank } from "../platform/weekly-exam";
import { getPlan, freshItem, itemHash } from "../platform/coaching-programme";
import { coachAction } from "../actions/coaching-cycle";
import { reflections } from "@/shared/coaching-cycle";
import { markAllNotificationsRead, markNotificationRead } from "../platform/notifications";
import { conversation } from "../platform/eva-conversation";
import { includedChat } from "../ai/eva-policy";
import { hasBrainPro } from "../platform/pro";
import { localDateKey } from "../platform/utils";
import { StudyMessage } from "../platform/public-message";
import { assessment, formAction, formOf } from "./assessment";
import { training } from "./training";
import { tools, studyTools } from "./study-tools";
import { games } from "./games";
import { clearNotifications } from "../actions/list-removal";
import { writeQuestionNote } from "../actions/question-notes";
import { createHelpRequest, listHelpRequests } from "../help/service";
import { extras } from "./extras";
import { mobileProfile, changeMobilePassword, preferences } from "./profile";
import { mobilePlans } from "./plans";
import { conversations, inProgress, threadKey } from "./sync";
import { inbox, pushRegistration, reminders } from "./notifications";

export type Data = Record<string, unknown>;
export type Book = Awaited<ReturnType<typeof getDreamBook>>;
export const id = z.string().min(1).max(160);
export async function handleStudent(user: AuthUser, data: Data, signal: AbortSignal) {
  const userId = user.id;
  const op = id.parse(data.op);
  if (op === "plans") return mobilePlans(userId);
  if (op === "inbox") return inbox(userId);
  if (op === "push") return pushRegistration(userId, data);
  if (op === "profile" || op === "editProfile") return mobileProfile(userId, op, data);
  if (op === "changePassword") return changeMobilePassword(data);
  if (op === "clear") return { count: await clearNotifications({ mode: "all" }) };
  if (op === "support") return { requests: await listHelpRequests(user) };
  if (op === "supportHistory" || op === "sendSupport") {
    const { studentSupport } = await import("./support");
    return studentSupport(user, op, data);
  }
  if (op === "requestHelp")
    return createHelpRequest(user, {
      requestKey: randomUUID(),
      subject: id.parse(data.subject),
      message: z.string().trim().min(10).max(2000).parse(data.message),
    });
  if (op === "note") {
    if (data.cost !== 1) throw new StudyMessage("Confirm the note price first.");
    return writeQuestionNote({
      source: id.parse(data.attempt),
      questionId: id.parse(data.questionId),
      confirmation: randomUUID(),
    });
  }
  if (op === "read") {
    if (data.all === true) await markAllNotificationsRead(userId);
    else await markNotificationRead(userId, id.parse(data.id));
    return { ok: true };
  }
  if (op === "invite") return { code: (await memberInvite(userId)).code };
  if (op === "audio") {
    if (!(await hasBrainPro(userId))) throw new StudyMessage("The audio library is for Pro members.");
    return {
      tracks: await prisma.studioRecording.findMany({
        where: { published: true, url: { startsWith: "r2:" } },
        select: {
          title: true,
          id: true,
          seconds: true,
          topic: true,
          language: true,
          sessions: { where: { userId }, select: { position: true, completedAt: true,lastPlayedAt:true } },
        },
        orderBy: { title: "asc" },
      }),
    };
  }
  if (op === "listen") {
    if (!(await hasBrainPro(userId))) throw new StudyMessage("The audio library is for Pro members.");
    const recordingId = id.parse(data.id);
    const track = await prisma.studioRecording.findFirst({
      where: { id: recordingId, published: true, url: { startsWith: "r2:" } },
      select: { seconds: true },
    });
    if (!track) throw new StudyMessage("Recording unavailable.");
    const now = new Date();
    const fields = {
      position:
        data.ended === true
          ? 0
          : z
              .number()
              .int()
              .min(0)
              .max(track.seconds || 86400)
              .parse(data.position),
      lastPlayedAt: now,
      ...(data.ended === true ? { completedAt: now } : {}),
    };
    await prisma.audioSession.upsert({
      where: { userId_recordingId: { userId, recordingId } },
      create: { userId, recordingId, unlockedDay: localDateKey(now), ...fields },
      update: fields,
    });
    return { ok: true };
  }
  if (op === "games" || op === "play" || op === "finish") return games(userId, op, data);
  const book = await getDreamBook(userId);
  if (tools.includes(op)) return studyTools(userId,book,op,data);
  if (op === "reminders") return reminders(userId, book);
  if (op === "preferences" || op === "savePreference") return preferences(userId, book, op, data);
  if (["catalogue", "saveDream", "ranking", "startRanking", "saveRanking", "submitRanking"].includes(op))
    return extras(userId, book, op, data);
  const active = book.active;
  const examId = active?.exam.id;
  if (op === "pastPapers") {
    const page = z.number().int().min(0).max(10000).default(0).parse(data.page);
    const rows = await prisma.examAttempt.findMany({
      where: { userId, status: "SUBMITTED", examId: data.examId ? id.parse(data.examId) : undefined },
      select: { dailyExamId: true, submittedAt: true, correctCount: true, incorrectCount: true,
        dailyExam: {select: {title: true}}, exam: {select: {name: true, shortName: true}} },
      orderBy: [{ submittedAt: "desc" }, {id: "desc"}],
      take: 21, skip: page * 20,
    });
    return { rows: rows.slice(0, 20), more: rows.length > 20 };
  }
  if (op === "home") {
    const [subscription, rewards, { alerts, unread }, attempts, rank, coach, pending, marking] = await Promise.all([
      prisma.subscription.findUnique({ where: { userId } }),
      rewardsWallet(userId),
      inbox(userId),
      examId
        ? prisma.examAttempt.findMany({
            where: { userId, examId, status: "SUBMITTED" },
            orderBy: { submittedAt: "desc" },
            take: 40,
            select: {
              dailyExamId: true,
              correctCount: true,
              incorrectCount: true,
              unansweredCount: true,
              timeTakenSeconds: true,
              submittedAt: true,
              scorePercent: true,
              dailyExam: { select: { title: true } },
            },
          })
        : [],
      dashboardRank(userId),
      getPlan(prisma, userId, book),
      inProgress(userId, book),
      prisma.examAttempt.findMany({
        where:{userId,status:"IN_PROGRESS",deadline:{gt:new Date(Date.now()-7*86400000)},
          OR:[{deadline:{lte:new Date()}},{reviewStartedAt:{not:null}}]},
        select:{dailyExamId:true,dailyExam:{select:{title:true}}},orderBy:{deadline:"desc"},take:5
      }),
    ]);
    const wallet = balance(subscription);
    const plan = wallet.current ? (subscription?.plan === "PRO_MONTHLY" ? "Pro" : "Standard") : "Free";
    const features = featureObject(subscription?.features);
    const p = coach?.plan;
    return {
      studyTools:true,
      name: user.name,
      avatarUrl: user.avatarUrl,
      email: user.email,
      plan,
      expires: wallet.current ? subscription?.endsAt : null,
      annual: wallet.current && !!features.annualAnchor,
      monthly: wallet.monthly,
      extra: wallet.extra,
      rewards: rewards.available,
      credits: wallet.monthly + wallet.extra + rewards.available,
      alerts,
      unread,
      rank: rank[0] ?? null,
      attempts,
      resume: [
        ...pending.filter(item => item.screen !== "rank" || !rank.length),
        ...marking.filter(row=>!pending.some(p=>p.id===row.dailyExamId)).map(row=>({
          screen:"paper",id:row.dailyExamId,title:row.dailyExam.title,sub:"Check marking status",
        })),
        ...(p?.current && coach?.profile.history.some(h => h.concept === p.current?.key && !h.submittedAt)
          ? [{screen:"coach", id: active?.code, title: p.current.topic, sub:"Resume coaching exercise"}] : []),
      ],
      coaching: p
        ? {
            phase: p.phase,
            advice: p.advice,
            minutes: p.minutes,
            days: p.days,
            paused: p.paused,
            blocks: p.blocks,
            focus: p.current?.topic,
          }
        : null,
      active: active?.code,
      timezone: book.timezone,
      dreams: book.dreams.map((d) => ({
        code: d.code,
        category: d.exam.category,
        name: d.exam.shortName || d.exam.name,
        title: d.title,
        date: d.date,
        level: d.level,
        waiting: d.waitingForResult,
        examId: d.exam.id,
        start: d.target?.dailyStartMinutes,
      })),
    };
  }
  if (op === "focus") {
    const dream = book.dreams.find((d) => d.code === data.code);
    if (!dream) throw new StudyMessage("Choose a saved dream.");
    await prisma.studentProfile.update({
      where: { userId },
      data: { focusDreamCode: dream.code, targetExamId: dream.target?.examId ?? null },
    });
    return { ok: true };
  }
  if (op === "notes") {
    const page = z.number().int().min(0).max(10000).default(0).parse(data.page);
    const rows = await prisma.learnerExamNote.findMany({
      where: { userId, examId: data.all === true ? undefined : examId },
      select: { id: true, topic: true, content: true, stem: true, examName: true },
      orderBy: [{ updatedAt: "desc" }, {id: "desc"}],
      skip: page * 20, take: 21,
    });
    return {notes: rows.slice(0,20), more: rows.length > 20};
  }
  if (op === "coach") {
    const state = await getPlan(prisma, userId, book);
    if (!state) throw new StudyMessage("Personal coaching needs an active plan and an exam.");
    const focus = state.plan.current;
    const pending =
      focus && state.profile.history.find((h) => h.concept === focus.key && !h.submittedAt);
    const q =
      focus && pending ? await freshItem(prisma, userId, state, focus, pending.questionId) : null;
    return {
      reflections,
      focus,
      topics: state.profile.topics
        .slice(0, 12)
        .map((t) => ({ topic: t.topic, status: t.status, due: t.due })),
      goal: state.profile.preference?.goal,
      remaining: state.remaining,
      minutes: state.plan.minutes,
      drill:
        q && pending && itemHash(q) === pending.version
          ? { id: pending.id, stem: q.stem, options: q.options }
          : null,
    };
  }
  if (op === "coachUpdate") {
    const action = z.enum(["schedule", "begin", "answer"]).parse(data.action);
    if (!examId || data.exam !== examId) throw new StudyMessage("Refresh your current exam.");
    await formAction(() =>
      coachAction(
        formOf({
          exam: examId,
          action,
          source: data.source,
          reflection: data.reflection,
          drill: data.drill,
          choice: data.choice,
          minutes: data.minutes,
          goal: data.goal ?? "",
          pause: data.pause ?? 0,
        }),
      ),
    );
    return { ok: true };
  }
  if (op === "messages") return conversations(userId, examId ?? "general", data);
  if (op === "chat") {
    if (!includedChat()) throw new StudyMessage("Chat is currently unavailable.");
    const question = z.string().trim().min(1).max(1000).parse(data.question);
    const thread = threadKey.optional().parse(data.threadId);
    let reply = "";
    await conversation(
      { userId, threadId: thread && thread !== "history" ? thread : null, examId: id.parse(data.examId), requestId: randomUUID(), question },
      signal,
      (delta) => {
        reply += delta;
      },
    );
    return { reply };
  }
  if (["assessment", "interview", "begin", "answer"].includes(op))
    return assessment(userId, book, op, data);
  return training(userId, book, op, data);
}
