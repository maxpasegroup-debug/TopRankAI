import { requireStudyUser } from "@/server/platform/study-access";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { studioRank } from "@/server/platform/studio-rank";
import { enterRankChallenge } from "@/server/actions/studio-dreams";
import { GoalPicker, StudioHero } from "@/components/platform/app/StudioLayout";
import { prisma } from "@/server/db";
export const metadata = { title: "My Rank" };
export default async function Page() {
  const user = await requireStudyUser(),
    book = await getDreamBook(user.id),
    target = book.active?.target;
  const now = new Date(),
    from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [ranks, mocks] = target
    ? await Promise.all([
        studioRank(user.id, target.examId, from),
        prisma.mockExam.findMany({
          where: {
            examId: target.examId,
            status: "PUBLISHED",
            revealPolicy: "AFTER_SUBMISSION",
          },
          select: { id: true, title: true, durationSeconds: true },
          orderBy: { title: "asc" },
        }),
      ])
    : [[], []];
  return (
    <div className="studio-stack">
      <StudioHero
        title="My"
        accent="rank"
        description="Compare your first scored sitting with learners who took the same TopRank paper."
        art="trophy"
      >
        <GoalPicker book={book} to="/app/rank" />
      </StudioHero>
      <section className="studio-panel">
        <h2>
          {from.toLocaleDateString("en-IN", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}{" "}
          competition
        </h2>
        <p>
          First submitted, answered attempt per identical paper this UTC month.
          Equal scores share a place.
        </p>
        {ranks.map((r, i) => (
          <div className="studio-row" key={i}>
            <b>{r.title}</b>
            <span>
              #{r.rank} of {r.participants} · {r.score} marks ·{" "}
              {r.date.toLocaleDateString("en-IN")}
            </span>
          </div>
        ))}
        {!ranks.length && <p>You have no qualifying result this month.</p>}
      </section>
      <section className="studio-panel">
        <h2>Available challenges</h2>
        {mocks.map((m) => (
          <form action={enterRankChallenge} key={m.id} className="studio-row">
            <span>
              {m.title} · {Math.ceil(m.durationSeconds / 60)} min
            </span>
            <input type="hidden" name="mock" value={m.id} />
            <button className="tp-btn">Open challenge</button>
          </form>
        ))}
        {!mocks.length && (
          <p>
            A challenge will appear when a reviewed competition paper is
            published for this exam.
          </p>
        )}
      </section>
    </div>
  );
}
