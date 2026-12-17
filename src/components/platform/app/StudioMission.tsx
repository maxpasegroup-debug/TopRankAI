import { WorkspaceLink as Link } from "./WorkspaceLink";
import { startFocusedSession } from "@/server/actions/studio-training";
import {
  getTrainingSessions,
  type Session,
} from "@/server/platform/studio-training";
import { localDateKey } from "@/server/platform/utils";
import { getPaperSchedule } from "@/server/platform/paper-schedule";
import { todayDate, formatDateTime } from "@/server/platform/utils";
import { examTime } from "@/shared/daily-workload";
import { ScheduleRefresh } from "./ScheduleRefresh";
import { startingAdvice } from "@/shared/training-setup";
import { discoveryFor } from "@/server/platform/discovery";
import { CoachingLine } from "./CoachingLine";
import { planWeek, reviewMinutes } from "@/shared/studio-plan";
import { PrepareExamButton } from "./PrepareExamButton";
import { PaperPreparationStatus } from "./PaperPreparationStatus";
import { EvaInsight, StudioLink, type Book } from "./StudioLayout";
import { Icon, type IconName } from "../Icon";

export const sessionIcons = {
  daily: "pen",
  weakness: "target",
  revision: "refresh",
} as const;
const markerIcons: Record<Session["status"], IconName> = {
  Ready: "play", "Ready to prepare": "pen", "In progress": "play",
  Completed: "check", Upcoming: "clock", Preparing: "refresh",
  Reschedule: "calendar", Delayed: "clock", Locked: "lock",
};
export function SessionAction({
  session,
  code,
  dailyCode,
  label,
}: {
  session: Session;
  code: string;
  dailyCode: string;
  label?: string;
}) {
  if (session.href)
    return (
      <StudioLink href={session.href}>
        {label ??
          (session.status === "Completed"
            ? "Review result"
            : session.status === "In progress"
              ? "Resume exam"
              : "Start exam")}
      </StudioLink>
    );
  if (session.purchase) return <PrepareExamButton code={dailyCode} purchase={session.purchase} label={"Prepare exam · " + session.purchase.cost + " credits"} className="tp-btn" />;
  if (session.slot !== undefined)
    return (
      <PrepareExamButton
        code={dailyCode}
        slot={session.slot}
        className="tp-btn"
        label={label ?? "Start exam"}
      />
    );
  if (session.status === "Ready" && session.kind !== "daily")
    return (
      <form action={startFocusedSession}>
        <input type="hidden" name="code" value={code} />
        <input type="hidden" name="sourceId" value={session.sourceId} />
        <input type="hidden" name="kind" value={session.kind} />
        <button className="tp-btn">
          {label ??
            (session.kind === "revision"
              ? "Start revision exam"
              : "Start weakness training")}{" "}
          <Icon name="play" size={15} />
        </button>
      </form>
    );
  return null;
}
export function SessionRail({
  sessions,
  book,
}: {
  sessions: Session[];
  book: Book;
}) {
  return (
    <ol className="arena-rail">
      {sessions.map((s) => (
        <li key={s.kind} className="arena-session" data-state={s.status}>
          <span className="arena-marker" aria-hidden="true">
            <Icon name={markerIcons[s.status]} size={15} />
          </span>
          <Icon name={sessionIcons[s.kind]} size={26} />
          <div className="arena-session-copy">
            <h3>{s.title}</h3>
            <p>{s.detail}</p>
            {s.count != null && (
              <small>
                {s.format && s.format + " · "}
                {s.count} {s.count === 1 ? "question" : "questions"} ·{" "}
                {s.marks != null && s.marks + " marks · "}{s.minutes} min
              </small>
            )}
          </div>
          <div className="arena-cta">
            {s.status === "Preparing" ? (
              <PaperPreparationStatus startedAt={s.preparationStartedAt} serverNow={Date.now()} />
            ) : <span className="world-status">{s.status}</span>}
            {book.active && (
              <SessionAction
                session={s}
                code={book.active.code}
                dailyCode={book.active.exam.code}
              />
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
export function PlanNeeded({ book }: { book: Book }) {
  const d = book.active;
  return (
    <section className="studio-panel">
      <h2>{d ? d.exam.shortName || d.exam.name : "Your first training plan"}</h2>
      <p>
        {d?.exam.guideOnly
          ? "Your first paper is scheduled for " + examTime(d.plan?.preferredStartMinutes ?? 480) + ". We’ll remind you ten minutes before to choose Prepare exam."
          : d
            ? "Choose your daily training time and number of papers."
            : "Choose the exam you want to train for."}
      </p>
      {d?.exam.guideOnly && <StudioLink href={"/app/dream-book?edit="+d.code}>Change schedule</StudioLink>}
      {!d?.exam.guideOnly && <StudioLink href={d ? "/app/dream-book?plan=" + d.code : "/app/dream-book?add=1"}>
        {d ? "Create my Top Rank Plan" : "Create my first dream"}
      </StudioLink>}
    </section>
  );
}
export async function StudioMission({
  sourceId,
  book,
  userId,
}: {
  book: Book;
  userId: string;
  sourceId?: string;
}) {
  const d = book.active;
  if (d?.waitingForResult) return <section className="studio-panel"><h2>Waiting for your result</h2><p>Your scheduled papers for {d.exam.shortName || d.exam.name} are paused. You can resume them from Dream Book whenever you’re ready.</p><Link className="studio-action" href="/app/dream-book">Open Dream Book</Link></section>;
  if (!d?.target || !d.plan) return <PlanNeeded book={book} />;
  const [discovery, sessions, schedule] = await Promise.all([
    discoveryFor(userId,book,d.code),
    getTrainingSessions(userId, d.target, sourceId),
    getPaperSchedule(userId,d.target,todayDate()),
  ]);
  const weekday =
    (new Date(localDateKey(new Date(), book.timezone) + "T12:00Z").getUTCDay() +
      6) %
    7;
  const planned = planWeek(d.plan)[weekday];
  const nextSitting=schedule.find(s=>!["SUBMITTED","MISSED","EXPIRED"].includes(s.status));
  const weakness = sessions.find((s) => s.kind === "weakness");
  return (
    <>
      <section id="daily-exam" className="studio-panel arena-main">
        <header className="arena-summary">
          <span className="world-symbol">
            <Icon name="book" size={26} />
          </span>
          <div>
            <h2>{d.exam.shortName || d.exam.name}</h2>
            <p>
              {d.title} · {d.level.toLowerCase()} · {planned.activity}
              {" · " + d.target.papersPerDay + (d.target.papersPerDay === 1 ? " paper" : " papers") + " each day · " + d.plan.minutes + " revision minutes"}
              {" · " + reviewMinutes[d.plan.intensity] + " minutes planned for review after each paper"}
              {planned.subject ? " · " + planned.subject : ""}
            </p>
          </div>
          <div className="arena-plan">
            <small>{nextSitting ? "Scheduled start · Paper "+(nextSitting.slot+1) : "Daily start"}</small>
            <b>{nextSitting ? formatDateTime(nextSitting.startsAt)+" IST" : examTime(d.target.dailyStartMinutes)}</b>
            <Link className="studio-action" href={"/app/dream-book?edit=" + d.code}>Change schedule</Link>
          </div>
        </header>
        {nextSitting && <ScheduleRefresh opensAt={+nextSitting.startsAt} watch={["Preparing","Upcoming"].includes(sessions[0].status)} />}
        {d.target.papersPerDay>1 && <p>Later papers open {d.target.paperGapMinutes ?? 45} minutes after you submit the preceding paper.</p>}
        <SessionRail sessions={sessions} book={book} />
      </section>
      <EvaInsight>
        {weakness?.status === "Ready"
          ? weakness.detail +
            " Use Revision Exam when you want to repeat the full paper."
          : sessions[2].status === "Completed"
            ? "You’ve finished today’s revision. Open the result to compare your answers and explanations."
            : <CoachingLine state={discovery} fallback={book.startingPoint ? startingAdvice[book.startingPoint] : "Start with the daily exam. I’ll review your answers before opening follow-up training."}/>}
      </EvaInsight>
      <div className="studio-links">
        <Link href="/app/notes">Open Notes</Link>
        <Link href={"/app/dream-book?plan=" + d.code}>Edit Top Rank Plan</Link>
      </div>
    </>
  );
}
