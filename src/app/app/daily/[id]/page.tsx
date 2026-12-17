import { StudyMessage } from "@/server/platform/public-message";
import { activeBlock, paperBlocks, timingLabel } from "@/server/platform/paper-clock";
import { paperPrice } from "@/server/platform/eva-inventory";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Icon } from "@/components/platform/Icon";
import { DailyPlayer } from "@/components/platform/app/DailyPlayer";
import { StartExamButton } from "@/components/platform/app/StartExamButton";
import { featureObject } from "@/server/platform/training-wallet";
import { requireAuth } from "@/server/auth/session";
import { getAttemptPaper, paperMarkingRules, readPaperQuestions } from "@/server/platform/daily-exam";
import { attemptAnswerSchema } from "@/server/platform/validation";
import { EvaCompanion } from "@/components/eva/eva-companion";
import { formatDate, toNumber } from "@/server/platform/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Daily exam" };

export default async function DailyExamPlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireAuth();

  let paper;
  try {
    paper = await getAttemptPaper(user.id, id);
  } catch (error) {
    if (error instanceof StudyMessage && error.message!=="Daily exam not found.") return (
      <section className="tp-card tp-card-pad"><p role="alert">{error.message}</p>
        <a className="tp-btn tp-btn-accent tp-mt-16" href={"/app/daily/"+encodeURIComponent(id)}>Reload paper</a>
      </section>
    );
    notFound();
  }

  if (paper.state === "SUBMITTED") redirect(`/app/daily/${id}/result`);

  const daily = paper.dailyExam;
  const meta = paper.meta;
  const blocks = paperBlocks(daily.configSnapshot);
  const {practiceNote,adaptive}=featureObject(daily.configSnapshot);
  const marking = readPaperQuestions(daily.configSnapshot);

  if (paper.state === "NOT_STARTED") {
    const warning = daily.status === "MISSED" || daily.status === "EXPIRED" || daily.status === "SUBMITTED";
    return (
      <>
        <div className="tp-page-head">
          <div>
            <div className="tp-eyebrow">Daily exam</div>
            <h1>{daily.title}</h1>
            <p>{formatDate(daily.scheduledDate, { weekday: "long", day: "numeric", month: "long" })}</p>
            {meta ? (
              <div className="tp-row tp-gap-8 tp-wrap" style={{ marginTop: 10 }}>
                <span className={`tp-pill ${meta.mode === "FULL_MOCK" ? "tp-pill-ok" : meta.mode === "CUSTOM_TEST" ? "tp-pill-brand" : "tp-pill-warn"}`}>
                  {meta.mode === "FULL_MOCK" ? "Full-length paper" : meta.mode === "CUSTOM_TEST" ? (meta.trainingLabel ?? "Custom test") : "Practice set"}
                </span>
                <span className="tp-pill">
                  {meta.mode === "FULL_MOCK"
                    ? `${daily.questionIds.length} questions · ${daily.durationMinutes} minutes`
                    : meta.mode === "CUSTOM_TEST"
                      ? `${daily.questionIds.length} questions · ${daily.durationMinutes} minutes${meta.trainingLabel ? "" : " · your selection"}`
                      : `${daily.questionIds.length} of ${meta.officialTotal} official questions`}
                </span>
              </div>
            ) : null}
          </div>
          <Link className="tp-btn tp-btn-ghost" href="/app/training">Back to papers</Link>
        </div>

        <div className="tp-dash">
          <section className="tp-daily-card">
            <div className="tp-row tp-gap-12"><EvaCompanion compact context={{ phase: "welcome" }} /><span className="tp-eyebrow">EVA · Before you begin</span></div>
            <h2>{warning ? "This paper is closed." : "The timer starts when you begin."}</h2>
            <p className="tp-small tp-muted" style={{ maxWidth: 540 }}>
              {warning
                ? "This daily paper belongs to a previous day or was already closed. It cannot be started now. A missed day is recorded honestly rather than back-filled."
                : "Answer every question you can. You can flag questions and revisit them before submitting. The paper closes automatically when the timer ends."}
            </p>
            <div className="tp-daily-facts">
              <span className="tp-daily-fact"><Icon name="layers" />{daily.questionIds.length} questions</span>
              <span className="tp-daily-fact"><Icon name="clock" />{daily.durationMinutes} minutes</span>
              <span className="tp-daily-fact"><Icon name="target" />{toNumber(daily.totalMarks)} marks</span>
            </div>
            {warning ? (
              <Link className="tp-btn" href="/app/training?view=history">View paper history</Link>
            ) : (
              <StartExamButton prepaid={featureObject(daily.configSnapshot).preparationPaid === true} cost={paperPrice(daily.questionIds.length)} dailyExamId={daily.id} />
            )}
          </section>

          <aside className="tp-card tp-card-pad">
            <h3 style={{ fontSize: 17, marginBottom: 12 }}>Before you begin</h3>
            <div className="tp-stack tp-gap-12 tp-small tp-muted">
              <p><strong style={{ color: "var(--tp-ink)" }}>One attempt.</strong> Submitting ends the paper for today.</p>
              {typeof practiceNote==="string" && <p>{practiceNote}</p>}
              {marking.some(q=>q.partialCredit) &&
                <p>For multiple-select questions, a complete answer earns 4 marks. If you choose only some correct options, you earn 1 mark per correct selection. Choosing any wrong option costs 1 mark.</p>}
              {marking.some(q=>q.qualifyingOnly) &&
                <p>English is qualifying only. Your ranking score excludes these marks.</p>}
              {paperMarkingRules(daily.configSnapshot).map(rule => <p key={rule.section + "/" + rule.marks + "/" + rule.penalty}>
                <strong>{rule.section || "Marking"}</strong><br />
                {rule.openResponse ? <>Up to {rule.marks} marks · EVA estimate</> :
                  <>Correct +{rule.marks} · Incorrect {rule.hasPenalty ? "−" + rule.penalty : "0"} · Unanswered 0</>}
              </p>)}
              {blocks && <p><strong>Timed sections</strong><br/>{timingLabel(blocks)}. Each section closes automatically. You cannot go back.</p>}
              <p><strong style={{ color: "var(--tp-ink)" }}>Time limit.</strong> Your timer keeps running if you refresh the page or leave the exam.</p>
            </div>
            <div className="tp-note tp-mt-16">
              <strong>Scoring.</strong> You’ll see your marks and accuracy after you submit.

            </div>
          </aside>
        </div>
      </>
    );
  }

  const block = activeBlock(daily,paper.attempt.deadline);
  const draft = attemptAnswerSchema.parse(paper.attempt.draftAnswers);
  const draftIndex = paper.attempt.draftIndex;
  return (
    <>
      <div className="tp-page-head">
        <div>
          <div className="tp-eyebrow">In progress</div>
          <h1>{daily.title}</h1>
          <p>{daily.questionIds.length} questions · {daily.durationMinutes} minutes · the clock is running</p>
        </div>
        <span className="tp-pill tp-pill-warn"><Icon name="clock" size={14} /> Resume in Training Arena · Time keeps running</span>
      </div>

      <DailyPlayer
        key={paper.attempt.id + "/" + (block?.number ?? 0)}
        block={block ? {adaptive:adaptive===true,number:block.number,count:block.count,previousAnswers:draft.filter(a=>!block.ids.includes(a.questionId) && a.selected.length).length,total:daily.questionIds.length} : undefined}
        dailyExamId={daily.id}
        attemptId={paper.attempt.id}
        initialDraft={block ? draft.filter(a=>block.ids.includes(a.questionId)) : draft}
        initialIndex={block ? Math.min(block.ids.length - 1, Math.max(0, draftIndex - block.start)) : draftIndex}
        initialRevision={paper.attempt.draftRevision}
        paper={block ? paper.paper.slice(block.start,block.next) : paper.paper}
        remainingSeconds={block ? Math.max(0,Math.ceil((block.end-Date.now())/1000)) : paper.remainingSeconds}
        durationMinutes={daily.durationMinutes}
        totalMarks={toNumber(daily.totalMarks)}
      />
    </>
  );
}
