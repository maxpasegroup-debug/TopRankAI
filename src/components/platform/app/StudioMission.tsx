import { WorkspaceLink as Link } from "./WorkspaceLink";
import { startFocusedSession } from "@/server/actions/studio-training";
import {
  getTrainingSessions,
  type Session,
} from "@/server/platform/studio-training";
import { getSyllabusCompletion } from "@/server/platform/candidate";
import { localDateKey } from "@/server/platform/utils";
import { startingAdvice } from "@/shared/training-setup";
import { planWeek } from "@/shared/studio-plan";
import { PrepareExamButton } from "./PrepareExamButton";
import { EvaInsight, StudioLink, type Book } from "./StudioLayout";
import { Icon } from "../Icon";

export const sessionIcons = {
  daily: "pen",
  weakness: "target",
  revision: "refresh",
} as const;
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
            <Icon
              name={
                s.status === "Completed"
                  ? "check"
                  : s.status === "Locked"
                    ? "lock"
                    : "play"
              }
              size={13}
            />
          </span>
          <Icon name={sessionIcons[s.kind]} size={26} />
          <div className="arena-session-copy">
            <h3>{s.title}</h3>
            <p>{s.detail}</p>
            {s.count != null && (
              <small>
                {s.kind === "daily" && !s.href ? "Up to " : ""}
                {s.count} {s.count === 1 ? "question" : "questions"} ·{" "}
                {s.minutes} min
              </small>
            )}
          </div>
          <div className="arena-cta">
            <span className="world-status">{s.status}</span>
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
      <h2>{d ? d.title : "Your first training plan"}</h2>
      <p>
        {d?.exam.guideOnly
          ? "You can study the exam guide while its reviewed practice bank is being prepared."
          : d
            ? "Choose your daily training time and number of papers."
            : "Choose the exam you want to train for."}
      </p>
      {d?.exam.guideOnly && <Link className="studio-action" href={"/app/dream-book?edit="+d.code}>Change preferred papers per day</Link>}
      <StudioLink
        href={
          !d
            ? "/app/dream-book?add=1"
            : d.exam.guideOnly
              ? "/app/guides/" + d.exam.code
              : "/app/dream-book?plan=" + d.code
        }
      >
        {!d
          ? "Create my first dream"
          : d.exam.guideOnly
            ? "Explore exam guide"
            : "Create my Top Rank Plan"}
      </StudioLink>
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
  if (!d?.target || !d.plan) return <PlanNeeded book={book} />;
  const [sessions, syllabus] = await Promise.all([
    getTrainingSessions(userId, d.target, sourceId),
    getSyllabusCompletion(userId, d.target.examId),
  ]);
  const weekday =
    (new Date(localDateKey(new Date(), book.timezone) + "T12:00Z").getUTCDay() +
      6) %
    7;
  const planned = planWeek(d.plan)[weekday];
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
              {planned.subject ? " · " + planned.subject : ""}
            </p>
          </div>
          <div className="arena-plan">
            <Link className="studio-action" href={"/app/dream-book?edit=" + d.code}>Change papers per day</Link>
            <small>Syllabus progress</small>
            <progress
              max="100"
              value={syllabus.percent}
              aria-label="Syllabus progress"
            />
            <b>{syllabus.percent}%</b>
          </div>
        </header>
        <SessionRail sessions={sessions} book={book} />
      </section>
      <EvaInsight>
        {weakness?.status === "Ready"
          ? weakness.detail +
            " Use Revision Exam when you want to repeat the full paper."
          : sessions[2].status === "Completed"
            ? "You’ve finished today’s revision. Open the result to compare your answers and explanations."
            : book.startingPoint ? startingAdvice[book.startingPoint] : "Start with the daily exam. I’ll review your answers before opening follow-up training."}
      </EvaInsight>
      <div className="studio-links">
        <Link href="/app/syllabus">Study the syllabus</Link>
        <Link href={"/app/dream-book?plan=" + d.code}>Edit Top Rank Plan</Link>
      </div>
    </>
  );
}
