import { paperStanding } from "@/shared/exam-standing";
import { WorkspaceLink as Link } from "./WorkspaceLink";
import { EVA } from "@/components/eva/eva-companion";
import { Icon, type IconName } from "../Icon";
import { prisma } from "@/server/db";
import { getReadiness } from "@/server/platform/insights";
import { getSyllabusCompletion } from "@/server/platform/candidate";
import { dashboardRank } from "@/server/platform/weekly-exam";
import { getTrainingSessions } from "@/server/platform/studio-training";
import { nextKind } from "@/server/platform/studio-brain";
import { localDateKey } from "@/server/platform/utils";
import type { Book } from "./StudioLayout";
import { SessionAction, sessionIcons } from "./StudioMission";

function Metric({
  icon,
  value,
  label,
}: {
  icon: IconName;
  value: string;
  label: string;
}) {
  return (
    <div className="world-metric">
      <Icon name={icon} size={24} />
      <div>
        <strong>{value}</strong>
        <small>{label}</small>
      </div>
    </div>
  );
}
function CardTitle({
  icon,
  children,
}: {
  icon: IconName;
  children: React.ReactNode;
}) {
  return (
    <h2 className="world-title">
      <Icon name={icon} size={21} />
      {children}
    </h2>
  );
}
export async function MyWorldDashboard({
  book,
  userId,
  paid,
}: {
  book: Book;
  userId: string;
  paid: boolean;
}) {
  const d = book.active,
    exam = d?.target,
    today = localDateKey(new Date(), book.timezone),
    now = new Date();
  const weekStart = new Date(today + "T12:00Z");
  weekStart.setUTCDate(weekStart.getUTCDate() - 6);
  const list = d
    ? [d, ...book.dreams.filter((goal) => goal.code !== d.code)].slice(0, 3)
    : [];
  const [readiness, sessions, brain, last, ranks, goals] = await Promise.all([
    exam && paid ? getReadiness(userId, exam) : null,
    exam && paid && d?.plan ? getTrainingSessions(userId, exam) : [],
    paid
      ? prisma.brainSession.count({
          where: {
            userId,
            finishedAt: { not: null },
            day: { gte: weekStart.toISOString().slice(0, 10), lte: today },
          },
        })
      : 0,
    paid
      ? prisma.brainSession.findFirst({
          where: { userId, day: { lte: today } },
          orderBy: { day: "desc" },
        })
      : null,
    paid ? dashboardRank(userId) : [],
    Promise.all(
      list.map(async (goal) => ({
        goal,
        progress:
          goal.target && paid
            ? await getSyllabusCompletion(userId, goal.target.examId)
            : null,
      })),
    ),
  ]);
  const resume = sessions.find((s) => s.status === "In progress");
  const next = resume ?? sessions.find((s) => s.status === "Ready");
  const current = last?.day === today ? last : null,
    brainKind = current?.kind ?? nextKind(last?.kind),
    rank = ranks[0];
  const completed = sessions.filter((s) => s.status === "Completed").length;
  const accuracy = readiness?.answered
    ? Math.round(readiness.accuracy) + "%"
    : "—";
  const destination = (path: string) => (paid ? path : "/app?plans=required");
  const weakness = sessions.find(
    (s) => s.kind === "weakness" && s.status === "Ready",
  );
  const insight = readiness?.sampledPapers === 1 && readiness.latestPaper
    ? paperStanding(readiness.latestPaper, true)
    : weakness
    ? weakness.detail + " Start there, then revisit the questions you missed."
    : readiness?.answered
      ? "Your recent papers put your accuracy at " +
        accuracy +
        ". Review your latest result before the next sitting."
      : "Take your first paper so I can show you which subjects to practise next.";
  return (
    <>
      <div className="world-metrics" aria-label="Training at a glance">
        <Metric
          icon="flame"
          value={
            readiness
              ? readiness.streak + (readiness.streak === 1 ? " day" : " days")
              : "—"
          }
          label="Training streak"
        />
        <Metric
          icon="layers"
          value={d ? d.level.toLowerCase() : "—"}
          label="Preparation level"
        />
        <Metric icon="target" value={accuracy} label="Practice accuracy" />
        <Metric
          icon="book"
          value={
            readiness?.syllabus.total ? readiness.syllabus.percent + "%" : "—"
          }
          label="Syllabus coverage"
        />
        <Metric
          icon="pulse"
          value={paid ? brain + " / 7" : "—"}
          label="Brain days this week"
        />
      </div>
      <div className="world-grid">
        <section className="world-card world-main">
          <CardTitle icon="calendar">Today’s Training</CardTitle>
          <div className="world-caption">
            <span>
              {d?.exam.shortName || d?.exam.name || "No active dream"}
            </span>
            {sessions.length > 0 && (
              <span>
                {completed} of {sessions.length} complete
              </span>
            )}
          </div>
          {(sessions.length
            ? sessions
            : ([
                {
                  kind: "daily",
                  title: "Daily Practice Exam",
                  status: paid ? "No plan" : "Introductory mock",
                },
                {
                  kind: "weakness",
                  title: "Weakness Training",
                  status: paid ? "No plan" : "Plan needed",
                },
                {
                  kind: "revision",
                  title: "Revision Exam",
                  status: paid ? "No plan" : "Plan needed",
                },
              ] as const)
          ).map((s) => (
            <Link
              key={s.kind}
              href="/app/training"
              className="world-session-line"
            >
              <Icon
                name={s.status === "Completed" ? "check" : sessionIcons[s.kind]}
                size={18}
              />
              <span>
                <b>{s.title}</b>
                {"minutes" in s && s.minutes ? (
                  <small>{s.minutes} min</small>
                ) : null}
              </span>
              <small>{s.status}</small>
            </Link>
          ))}
          {next && d ? (
            <SessionAction
              session={next}
              code={d.code}
              dailyCode={d.exam.code}
              label={resume ? "Resume training" : "Start today’s training"}
            />
          ) : (
            <Link
              className="tp-btn"
              href={
                !d
                  ? "/app/dream-book?add=1"
                  : !d.plan && !d.exam.guideOnly
                    ? "/app/dream-book?plan=" + d.code
                    : "/app/training"
              }
            >
              {!d
                ? "Create my first dream"
                : !d.plan && !d.exam.guideOnly
                  ? "Create my Top Rank Plan"
                  : paid
                    ? "Open Training Arena"
                    : "Open introductory mock"}{" "}
              <Icon name="arrow-right" size={16} />
            </Link>
          )}
        </section>
        <section className="world-card">
          <CardTitle icon="layers">My Exam Progress</CardTitle>
          <div className="world-goals">
            {goals.map(({ goal, progress }) => (
              <Link
                key={goal.code}
                href={"/app/dream-book?plan=" + goal.code}
                className="world-goal"
              >
                <span className="world-symbol">
                  <Icon
                    name={
                      goal.exam.category === "banking-insurance"
                        ? "bank"
                        : "cap"
                    }
                  />
                </span>
                <div>
                  <strong>{goal.exam.shortName || goal.exam.name}</strong>
                  <small>
                    {goal.exam.guideOnly
                      ? "Exam guide"
                      : progress?.total
                        ? "Syllabus coverage"
                        : "Syllabus progress"}
                  </small>
                  {progress?.total ? (
                    <progress
                      max="100"
                      value={progress.percent}
                      aria-label={goal.exam.name + " syllabus coverage"}
                    />
                  ) : null}
                </div>
                <b>{progress?.total ? progress.percent + "%" : "—"}</b>
              </Link>
            ))}
            {!goals.length && (
              <p>Your saved exams and training plans appear here.</p>
            )}
          </div>
          {d && (
            <div className="world-milestone">
              <Icon name="flag" size={17} />
              <div>
                <strong>Next milestone</strong>
                <p>
                  {!d.target
                    ? "Explore the guide for " + d.exam.name + "."
                    : !readiness?.answered
                      ? "Finish your first scored practice session."
                      : sessions.some(
                            (s) =>
                              s.kind === "revision" && s.status === "Ready",
                          )
                        ? "Complete your revision exam."
                        : readiness.syllabus.total >
                            readiness.syllabus.completed
                          ? "Complete your next syllabus topic."
                          : "Build your next training day."}
                </p>
              </div>
            </div>
          )}
          <Link className="world-link" href="/app/dream-book">
            Open Dream Book <Icon name="arrow-right" size={15} />
          </Link>
        </section>
        <aside className="world-card world-mentor">
          <CardTitle icon="spark">EVA Insight</CardTitle>
          <EVA compact state="encouraging" />
          <p>{insight}</p>
          <Link className="world-link" href={destination("/app/eva")}>
            Ask EVA <Icon name="arrow-right" size={15} />
          </Link>
        </aside>
        <section className="world-card world-mini">
          <CardTitle icon="pulse">Daily Brain Challenge</CardTitle>
          <div className="world-preview">
            <span className="world-matrix" aria-hidden="true">
              {Array.from({ length: 9 }, (_, i) => (
                <i key={i} />
              ))}
            </span>
            <div>
              <strong>
                {paid ? brainKind + " challenge" : "Brain Studio"}
              </strong>
              <p>
                {current?.finishedAt
                  ? current.correct + " of 3 correct today"
                  : brainKind === "Memory"
                    ? "Recall a sequence in three short rounds."
                    : "Practise " +
                      brainKind.toLowerCase() +
                      " in three short rounds."}
              </p>
            </div>
          </div>
          <Link className="world-link" href={destination("/app/brain")}>
            {current?.finishedAt
              ? "Review challenge"
              : current?.startedAt
                ? "Resume challenge"
                : "Open challenge"}{" "}
            <Icon name="arrow-right" size={15} />
          </Link>
        </section>
        <section className="world-card world-mini">
          <CardTitle icon="trophy">My Rank</CardTitle>
          <div className="world-preview">
            <div className="world-podium" aria-hidden="true">
              <i>2</i>
              <i>1</i>
              <i>3</i>
            </div>
            <div>
              <strong>{rank ? "#" + rank.rank : "Unranked"}</strong>
              <p>
                {rank
                  ? "Of " + rank.participants + " on " + rank.title
                  : "Take the Ranking Test to earn your platform rank."}
              </p>
            </div>
          </div>
          <Link className="world-link" href={destination("/app/rank")}>
            Open My Rank <Icon name="arrow-right" size={15} />
          </Link>
        </section>
        <section className="world-card world-mini">
          <CardTitle icon="chart">My Progress</CardTitle>
          <div className="world-preview">
            <div
              className="world-gauge"
              style={
                {
                  "--world-progress": (readiness?.score ?? 0) + "%",
                } as React.CSSProperties
              }
            >
              <strong>{readiness ? readiness.score : "—"}</strong>
            </div>
            <div>
              <strong>Readiness index</strong>
              <p>
                {readiness?.answered
                  ? readiness.answered + " answered in recent papers."
                  : "Your training results build this score."}
              </p>
            </div>
          </div>
          <Link className="world-link" href={destination("/app/evolution")}>
            View My Evolution <Icon name="arrow-right" size={15} />
          </Link>
        </section>
      </div>
    </>
  );
}
