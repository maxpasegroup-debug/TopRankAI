import { requireStudyUser } from "@/server/platform/study-access";
import { StudioHero, EvaInsight } from "@/components/platform/app/StudioLayout";
import { prepareSunday, weeklyBoard } from "@/server/platform/weekly-exam";
import { sundayWindow, type MarkedWeeklyQuestion } from "@/shared/sunday-exam";
import { SundayExam } from "@/components/platform/app/SundayExam";
export const metadata = { title: "My Rank" };
export default async function Page() {
  const user = await requireStudyUser(),
    window = sundayWindow();
  const [paper, board] = await Promise.all([
    prepareSunday(window.next),
    weeklyBoard(window.latest, user.id),
  ]);
  const items = paper.questions as unknown as MarkedWeeklyQuestion[];
  const date = (day: string) =>
    new Date(day + "T12:00:00Z").toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    });
  return (
    <div className="studio-stack">
      <StudioHero
        title="My"
        accent="rank"
        art="trophy"
        description="Your place in TopRank’s weekly platform exam."
      />
      <EvaInsight>
        Every Sunday I’ll have one shared paper ready for everyone. Each correct
        answer earns one point. Equal scores share a rank.
      </EvaInsight>
      <section className="studio-panel studio-stack">
        <h2>Sunday exam · {date(window.next)}</h2>
        <p>
          {items.length} questions · One submission · Open Sunday, midnight to
          midnight IST
        </p>
        {window.open ? (
          board.rank ? (
            <strong>
              Submitted · {board.score} / {items.length}
            </strong>
          ) : (
            <SundayExam
              day={window.next}
              questions={items.map(({ id, text, choices }) => ({
                id,
                text,
                choices,
              }))}
            />
          )
        ) : (
          <p>Your next paper opens on {date(window.next)}.</p>
        )}
      </section>
      <section className="studio-panel">
        <h2>Platform rankings · {date(window.latest)}</h2>
        <p>
          {board.rank
            ? "Your rank is #" + board.rank + " of " + board.participants + "."
            : board.participants + " submissions."}
        </p>
        {board.rows.length ? (
          board.rows.map((r) => (
            <div key={r.id} className="studio-row">
              <b>
                #{r.rank} · {r.id === user.id ? "You" : r.name.split(/\s+/)[0]}
              </b>
              <span>{r.score} points</span>
            </div>
          ))
        ) : (
          <p>The leaderboard opens with the first submission.</p>
        )}
      </section>
    </div>
  );
}
