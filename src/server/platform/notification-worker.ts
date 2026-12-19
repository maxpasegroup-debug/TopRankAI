import { logger } from "@/server/logger";
import { sendNotification } from "web-push";
import { prisma } from "@/server/db";
import { getCandidateExams, partForSlot } from "./candidate";
import { sittingKey } from "./scheduled-sitting";
import { getPaperSchedule } from "./paper-schedule";
import { ensureDailyExam, recordPaperReady, submitDailyExam } from "./daily-exam";
import { pushKeys } from "./push-config";
import { sendNativeAlert } from "../mobile/notifications";
import { PREPARATION_MS } from "@/shared/daily-workload";
import { todayDate } from "./utils";

async function prepareDuePapers() {
  const day = todayDate();
  const users = await prisma.candidateExamTarget.findMany({
    where: { active: true, user: { status: "ACTIVE" }, exam: { active: true } },
    distinct: ["userId"], select: { userId: true },
  });
  for (const { userId } of users) {
    for (const target of await getCandidateExams(userId)) {
      const slots = await getPaperSchedule(userId, target, day);
      const due = slots.find(slot => slot.available && slot.status === "SCHEDULED");
      if (!due) continue;
      try {
        if (due.hasPaper) {
          const paper=await prisma.dailyExam.findFirst({where:{userId,examId:target.examId,scheduledDate:day,slot:due.slot}});
          if (paper) await recordPaperReady(paper);
          continue;
        }
        const part = partForSlot(target, day, due.slot);
        if (!part) continue;
        const key = sittingKey(target.targetId, day.toISOString().slice(0,10), due.slot, due.startsAt, target.level, part);
        const jobs = await prisma.paperPreparation.findMany({where:{sittingKey:key},select:{state:true}});
        if (!jobs.length || jobs.some(job => job.state !== "ready")) continue;
        const paper = await ensureDailyExam(userId, target, due.slot);
        await recordPaperReady(paper);
      } catch { /* Retry the next tick if the reviewed paper is still being prepared. */ }
    }
  }
}

type Delivery = { notificationId: string; endpoint: string; attempts: number };

async function deliverPush() {
  const keys = pushKeys();
  const jobs = await prisma.$queryRaw<Delivery[]>`
    UPDATE "PushDelivery" d SET "dueAt" = CURRENT_TIMESTAMP + interval '2 minutes', attempts = attempts + 1
    WHERE (d."notificationId",d.endpoint) IN
      (SELECT q."notificationId",q.endpoint FROM "PushDelivery" q WHERE q."dueAt" <= CURRENT_TIMESTAMP
       AND (${Boolean(keys)} OR q.endpoint LIKE 'expo:%')
       ORDER BY q."dueAt" LIMIT 32 FOR UPDATE SKIP LOCKED)
    RETURNING d."notificationId", d.endpoint, d.attempts`;
  await Promise.all(jobs.map(async job => {
    const where = { notificationId_endpoint: { notificationId: job.notificationId, endpoint: job.endpoint } };
    const row = await prisma.pushDelivery.findUnique({ where, include: { notification: true, device: { include: { session: true } } } });
    if (!row) return;
    const { session } = row.device;
    const discard = () => prisma.pushDelivery.deleteMany({ where: { notificationId: job.notificationId, endpoint: job.endpoint } });
    if (row.notification.dismissedAt || row.notification.readAt || session.revokedAt || session.expiresAt <= new Date() ||
        session.userId !== row.notification.userId || Date.now()-row.notification.createdAt.getTime() > 86400000) { await discard(); return; }
    const ttl = row.notification.id.startsWith("paper-reminder-")
      ? Math.floor((row.notification.createdAt.getTime() + PREPARATION_MS - Date.now()) / 1000)
      : 3600;
    if (ttl <= 0) { await discard(); return; }
    if (row.notification.id.startsWith("paper-ready-")) {
      const paper = await prisma.dailyExam.findFirst({ where: { id: row.notification.id.slice("paper-ready-".length), userId: session.userId, scheduledDate: todayDate(), status: "SCHEDULED" } });
      if (!paper) { await discard(); return; }
    }
    try {
      if (job.endpoint.startsWith("expo:")) await sendNativeAlert(job.endpoint, job.notificationId, ttl);
      else if (keys) await sendNotification({ endpoint: job.endpoint, keys: { auth: row.device.auth, p256dh: row.device.p256dh } },
        JSON.stringify({ id: job.notificationId, title: row.notification.title, body: row.notification.body.slice(0, 300) }),
        { vapidDetails: { ...keys, subject: "mailto:hello@toprankai.online" }, TTL: ttl, timeout: 10000 });
      await discard();
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await prisma.pushDevice.deleteMany({ where: { endpoint: job.endpoint, sessionId: session.id } });
      else if (job.attempts >= 6) await discard();
      else await prisma.pushDelivery.updateMany({ where: { notificationId: job.notificationId, endpoint: job.endpoint }, data: { dueAt: new Date(Date.now() + 30000 * 2 ** job.attempts) } });
    }
  }));
}

// A phone may be locked or offline at expiry. After a short grace period for the
// open player, grade only server-saved answers. The shared submission service
// locks scoring and handles concurrent requests. Failed provider reviews stay
// frozen for an explicit retry, never an unbounded background retry loop.
const deferred = new Map<string,number>();
export async function closeExpiredPapers() {
  const now=Date.now();
  for(const [id,until] of deferred) if(until<=now)deferred.delete(id);
  const rows=await prisma.examAttempt.findMany({
    where:{status:"IN_PROGRESS",reviewStartedAt:null,user:{status:"ACTIVE"},
      deadline:{gte:new Date(now-86400000),lte:new Date(now-15000)},
      ...(deferred.size?{id:{notIn:Array.from(deferred.keys())}}:{})},
    select:{id:true,userId:true},orderBy:{deadline:"asc"},take:12
  });
  for (const row of rows) {
    try { await submitDailyExam(row.userId,row.id,[]); }
    catch { deferred.set(row.id,Date.now()+600000); logger.warn("An expired paper needs another marking check."); }
  }
}

let timers: NodeJS.Timeout[] | undefined;
export function startNotificationDelivery() {
  if (timers) return;
  function schedule(task: () => Promise<void>, interval: number) {
    let busy = false;
    const run = async () => {
      if (busy) return;
      busy = true;
      try { await task(); } catch { logger.warn("Scheduled notification processing failed."); }
      finally { busy = false; }
    };
    void run();
    return setInterval(run, interval).unref();
  }
  timers = [schedule(prepareDuePapers, 10000), schedule(deliverPush, 10000), schedule(closeExpiredPapers, 30000)];
}
