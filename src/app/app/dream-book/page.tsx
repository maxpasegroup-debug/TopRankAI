import Link from "next/link";
import { requireAuth } from "@/server/auth/session";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { archiveDream, chooseDream } from "@/server/actions/studio-dreams";
import { canonicalExamCode } from "@/shared/exam-directory";
import { defaultPlan, dreamImage, goalTitle } from "@/shared/studio-plan";
import { ExamScheduleList } from "@/components/platform/app/ExamScheduleList";
import { DreamEditor } from "@/components/platform/app/DreamEditor";
import { Icon } from "@/components/platform/Icon";
import { StudioHero } from "@/components/platform/app/StudioLayout";
export const metadata = { title: "Dream Book" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    goal?: string;
    add?: string;
    edit?: string;
    plan?: string;
  }>;
}) {
  const user = await requireAuth(),
    book = await getDreamBook(user.id),
    q = await searchParams;
  const code = canonicalExamCode(q.plan || q.edit || q.goal || "");
  const dream = book.dreams.find((d) => d.code === code),
    exam = book.options.find((e) => canonicalExamCode(e.code) === code);
  const addable = book.options.filter(
    (e) => !book.dreams.some((d) => d.code === canonicalExamCode(e.code)),
  );
  if (exam && (q.plan || q.edit || q.add || !dream))
    return (
      <div className="studio-stack">
        <Link href="/app/dream-book">← Dream Book</Link>
        <DreamEditor
          code={code}
          name={exam.name} exam={exam} paperCodes={dream?.target?.parts.map(p=>p.code) ?? []}
          title={
            dream?.title ||
            goalTitle(exam.category, exam.shortName || exam.name)
          }
          level={dream?.level ?? "INTERMEDIATE"}
          date={dream?.date || ""}
          subjects={exam.subjectNames}
          initial={dream?.plan ?? defaultPlan()}
          planning={!!q.plan && !exam.guideOnly}
          paperMinutes={exam.dailyTestMinutes}
        />
        {q.plan && dream?.target && <details className="studio-panel"><summary>Daily paper schedule</summary><ExamScheduleList activeCode={dream.target.code} rows={[{targetId:dream.target.targetId,code:dream.target.code,name:dream.target.name,count:dream.target.papersPerDay,included:dream.target.includedPapers,durationMinutes:dream.target.durationMinutes,startMinutes:dream.target.dailyStartMinutes,monthlyUntil:dream.target.monthlyUntil?.toISOString()??null}]}/></details>}
      </div>
    );
  return (
    <div className="studio-stack">
      <StudioHero
        title="My"
        accent="dreams"
        description="Choose where you want to go and build a study week around it."
        art="summit"
      />
      {q.add && (
        <form className="studio-panel studio-form" method="get">
          <h2>Add a dream</h2>
          <input type="hidden" name="add" value="1" />
          <label>
            Exam
            <select required name="goal" defaultValue="">
              <option disabled value="">
                Choose an exam
              </option>
              {addable.map((e) => (
                <option key={e.code} value={e.code}>
                  {e.name}
                  {e.guideOnly ? " · Guide only" : ""}
                </option>
              ))}
            </select>
          </label>
          <button className="tp-btn">Continue</button>
        </form>
      )}
      <div className="studio-dream-grid">
        {(dream ? [dream] : book.dreams).map((d) => (
          <article className="studio-dream" key={d.code}>
            <img src={dreamImage(d.exam.category)} alt="" draggable={false} />
            <div>
              {book.active?.code === d.code && (
                <small className="studio-status">Current dream</small>
              )}
              <h2>{d.title}</h2>
              <p>
                {d.exam.shortName || d.exam.name} · {d.level.toLowerCase()}
              </p>
              <dl>
                <dt>Target</dt>
                <dd>{d.date || d.year || "Choose a date"}</dd>
                <dt>Next milestone</dt>
                <dd>
                  {d.exam.guideOnly
                    ? "Explore the exam guide"
                    : d.plan
                      ? "Complete your next planned session"
                      : "Build your first week"}
                </dd>
              </dl>
              {d.exam.guideOnly ? (
                <Link
                  className="studio-action"
                  href={"/app/guides/" + d.exam.code}
                >
                  Read exam guide →
                </Link>
              ) : d.plan ? (
                <form action={chooseDream}>
                  <input type="hidden" name="code" value={d.code} />
                  <input type="hidden" name="to" value="/app/training" />
                  <button className="studio-action">Start training →</button>
                </form>
              ) : (
                <Link className="studio-action" href={"?plan=" + d.code}>
                  Create my Top Rank Plan →
                </Link>
              )}
              <details>
                <summary>Manage dream</summary>
                <div className="studio-links">
                  <Link href={"?edit=" + d.code}>Edit dream</Link>
                  {d.plan && <Link href={"?plan=" + d.code}>Edit plan</Link>}
                  {book.active?.code !== d.code && (
                    <form action={chooseDream}>
                      <input name="code" type="hidden" value={d.code} />
                      <button>Select dream</button>
                    </form>
                  )}
                  <form action={archiveDream}>
                    <input name="code" type="hidden" value={d.code} />
                    <button>Archive dream</button>
                  </form>
                </div>
              </details>
            </div>
          </article>
        ))}
        {!q.add && (
          <Link className="studio-add" href="/app/dream-book?add=1">
            <Icon name="plus" size={30} />
            <b>Add a dream</b>
            <span>Choose an exam and set your target.</span>
          </Link>
        )}
      </div>
      {dream && <Link href="/app/dream-book">See all dreams</Link>}
    </div>
  );
}
