import { requireRole } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { availableWeeklyPaper, weeklyBoard } from "@/server/platform/weekly-exam";
import { rankingPractice, sundayWindow } from "@/shared/sunday-exam";
import { Metric, Pager, pageNumber } from "@/components/platform/admin/Reports";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ day?: string; p?: string }>;
}) {
  await requireRole(["PLATFORM_ADMIN"]);
  const window = sundayWindow(),
    paper = await availableWeeklyPaper(window.next);
  const dates = await prisma.weeklyRankPaper.findMany({
      orderBy: { day: "desc" },
      select: { day: true },
    }),
    params = await searchParams,
    selected = params.day,
    page = pageNumber(params.p);
  const day =
    selected && dates.some((d) => d.day === selected)
      ? selected
      : dates.some((d) => d.day === window.latest)
        ? window.latest
        : window.next;
  const board = await weeklyBoard(day, "", page);
  return (
    <div className="ops">
      <header>
        <div>
          <h1>Rankings</h1>
          <p>One shared weekly exam determines the platform leaderboard.</p>
        </div>
      </header>
      <div className="ops-metrics">
        <Metric
          label="Scheduled paper"
          value={window.next}
          note="Sunday · India Standard Time"
        />
        <Metric
          label="Questions prepared"
          value={Array.isArray(paper?.questions) ? paper?.questions.length : 0}
        />
        <Metric
          label="Submissions for selected week"
          value={board.participants}
        />
      </div>
      <section className="ops-card">
        <header>
          <h2>Leaderboard</h2>
          <form className="ops-search">
            <select aria-label="Competition date" name="day" defaultValue={day}>
              {dates.map((d) => (
                <option key={d.day} value={d.day}>{d.day === rankingPractice ? "General practice" : d.day}</option>
              ))}
            </select>
            <button className="tp-btn tp-btn-soft">View</button>
          </form>
        </header>
        {board.rows.length ? (
          <div className="ops-table">
            <table>
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Learner</th>
                  <th>Points</th>
                </tr>
              </thead>
              <tbody>
                {board.rows.map((r) => (
                  <tr key={r.id}>
                    <td>#{r.rank}</td>
                    <td>{r.name}</td>
                    <td>{r.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No submissions for {day}.</p>
        )}
        <Pager
          page={page}
          count={board.participants}
          size={100}
          href={(n) => "/admin/rankings?day=" + day + "&p=" + n}
        />
      </section>
    </div>
  );
}
