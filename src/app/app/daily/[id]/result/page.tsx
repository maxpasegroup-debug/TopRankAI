import { reviewPaperForRetest } from "@/server/actions/learning-check";
import { paperStanding } from "@/shared/exam-standing";
import { QuestionNoteActions } from "@/components/platform/app/QuestionNoteActions";
import { EvaCompanion } from "@/components/eva/eva-companion";
import Link from "next/link";
import { chooseDream } from "@/server/actions/studio-dreams";
import { canonicalExamCode } from "@/shared/exam-directory";
import { notFound, redirect } from "next/navigation";
import { Icon } from "@/components/platform/Icon";
import { prisma } from "@/server/db";
import { requireAuth } from "@/server/auth/session";
import { getAttemptResult } from "@/server/platform/daily-exam";
import { formatDate, formatDuration } from "@/server/platform/utils";
import { ExamFeedbackStatus } from "@/components/platform/app/ExamFeedbackStatus";
import { SubmissionCelebration } from "@/components/platform/app/TimerNotice";
import { ReviewPager } from "@/components/platform/app/ReviewPager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Exam result" };

const statusPill: Record<string, string> = {
  CORRECT: "tp-pill-ok",
  INCORRECT: "tp-pill-danger",
  UNANSWERED: "",
  EVALUATED: "tp-pill-warn",
};

export default async function DailyExamResultPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string; question?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const user = await requireAuth();

  const attempt = await prisma.examAttempt.findFirst({
    where: { dailyExamId: id, userId: user.id, status: "SUBMITTED" },
    select: { id: true, submittedAt: true },
  });
  if (!attempt) redirect(`/app/daily/${id}`);

  let result;
  try {
    result = await getAttemptResult(user.id, attempt.id);
  } catch {
    notFound();
  }

  const { attempt: info, review, subjectBreakdown, topicBreakdown, scorePercent, paperMeta } = result;
  const feedback = info.aiFeedback;

  const pageSize = 10;
  const questionIndex = review.findIndex((item) => item.id === query.question);
  const requestedPage = questionIndex >= 0 ? Math.floor(questionIndex / pageSize) + 1 : Number(query.page ?? "1");
  const totalPages = Math.max(1, Math.ceil(review.length / pageSize));
  const page = Math.min(Math.max(1, Number.isFinite(requestedPage) ? Math.floor(requestedPage) : 1), totalPages);
  const pageStart = (page - 1) * pageSize;
  const pageItems = review.slice(pageStart, pageStart + pageSize);
  const [savedNotes, firstAttempt] = await Promise.all([prisma.learnerExamNote.findMany({
    where: { userId: user.id, attemptId: attempt.id, questionId: { in: pageItems.map(item => item.id) } },
    select: { id: true, questionId: true, version: true },
  }), prisma.examAttempt.findFirst({
    where: { userId: user.id, examId: info.examId, status: "SUBMITTED" },
    orderBy: [{ submittedAt: "asc" }, { id: "asc" }], select: { id: true },
  })]);
  const noteByQuestion = new Map(savedNotes.map(note => [note.questionId, note]));
  const baseHref = `/app/daily/${id}/result`;

  const results = (
    <>
      <div className="tp-page-head">
        <div>
          <div className="tp-eyebrow">Result · {info.examName}</div>
          <h1>{info.title}</h1>
          <div className="tp-row tp-gap-8"><EvaCompanion compact context={{ phase: "review" }} /><p>EVA’s paper review · {info.incorrectCount ? `Let’s look at the ${info.incorrectCount} answers you missed.` : "Let’s review how you did."}</p></div>
          <p>
            {formatDate(info.scheduledDate, { weekday: "long", day: "numeric", month: "long" })} · submitted {formatDate(info.submittedAt, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
          </p>
          {paperMeta ? (
            <div className="tp-row tp-gap-8 tp-wrap" style={{ marginTop: 10 }}>
              <span className={`tp-pill ${paperMeta.mode === "FULL_MOCK" ? "tp-pill-ok" : paperMeta.mode === "CUSTOM_TEST" ? "tp-pill-brand" : "tp-pill-warn"}`}>
                {paperMeta.mode === "FULL_MOCK" ? "Full-length paper" : paperMeta.mode === "CUSTOM_TEST" ? (paperMeta.trainingLabel ?? "Custom test") : "Practice set"}
              </span>
              <span className="tp-pill">
                {paperMeta.mode === "FULL_MOCK"
                  ? `${paperMeta.officialTotal} questions · official pattern`
                  : paperMeta.mode === "CUSTOM_TEST"
                    ? `${review.length} questions${paperMeta.trainingLabel ? " · targeted practice" : " · your selection"}`
                    : `${review.length} of ${paperMeta.officialTotal} official questions`}
              </span>
            </div>
          ) : null}
        </div>
        <div className="tp-row tp-gap-8 tp-wrap">
          <Link className="tp-btn tp-btn-ghost" href="/app/training?view=history">Training history</Link>
          <a className="tp-btn tp-btn-soft" href="#review">Choose a question for notes</a>
          <form action={chooseDream}>{!paperMeta?.trainingLabel && <input type="hidden" name="source" value={id} />}<input type="hidden" name="code" value={canonicalExamCode(info.examCode)}/><input type="hidden" name="to" value="/app/training"/><button className="tp-btn">{!paperMeta?.trainingLabel ? "Open follow-up training" : "Return to Training Arena"} <Icon name="arrow-right" size={15}/></button></form>
        </div>
      </div>

      {info.incorrectCount > 0 && <form action={reviewPaperForRetest}><input type="hidden" name="paper" value={id}/><button className="studio-action">Open my correction plan</button></form>}
      <section className="tp-result-hero">
        <div
          className="tp-result-ring"
          style={{ ["--tp-ring" as string]: `${Math.max(scorePercent, 0)}%` }}
          aria-label={`${info.obtainedMarks} of ${info.totalMarks} marks`}
        >
          <div className="tp-result-ring-inner">
            <strong>{info.obtainedMarks}</strong>
            <span>of {info.totalMarks} marks</span>
          </div>
        </div>
        <div>
          <span className="tp-pill tp-pill-brand">Score after marking penalties</span>
          <h2 style={{ fontSize: "clamp(24px, 3vw, 32px)", margin: "12px 0 8px" }}>
            {info.obtainedMarks} of {info.totalMarks} marks
          </h2>
          <p className="tp-small tp-muted" style={{ maxWidth: 560 }}>
            {firstAttempt?.id === attempt.id ? paperStanding({ ...info, scorePercent, marks: info.obtainedMarks, maxMarks: info.totalMarks }, true) : feedback?.summary ?? `You answered ${info.correctCount} correctly and ${info.incorrectCount} incorrectly, with ${info.unansweredCount} left blank.`}
          </p>
          <div className="tp-result-facts">
            {review.some(q=>q.status==="EVALUATED") && <span className="tp-result-fact">EVA reviewed <b>{review.filter(q=>q.status==="EVALUATED").length}</b></span>}
            <span className="tp-result-fact">Objective accuracy <b>{info.accuracy.toFixed(1)}%</b></span>
            <span className="tp-result-fact">Correct <b>{info.correctCount}</b></span>
            <span className="tp-result-fact">Incorrect <b>{info.incorrectCount}</b></span>
            <span className="tp-result-fact">Unanswered <b>{info.unansweredCount}</b></span>
            <span className="tp-result-fact">Negative <b>−{info.negativeMarks}</b></span>
            <span className="tp-result-fact">Time <b>{formatDuration(info.timeTakenSeconds)}</b> of {info.durationMinutes}m</span>
          </div>
        </div>
      </section>

      <section className="tp-card tp-card-pad tp-mt-24">
        <div className="tp-row-between" style={{ marginBottom: 14 }}>
          <h3 style={{ fontSize: 17 }}>Subject breakdown</h3>
          <span className="tp-xs tp-faint">Objective accuracy · correct ÷ attempted</span>
          {typeof info.practiceNote==="string" && <p className="tp-small tp-muted">{info.practiceNote}</p>}
        </div>
        {subjectBreakdown.length ? (
          <div className="tp-grid tp-grid-3">
            {subjectBreakdown.map((subject) => {
              const answered = subject.correct + subject.incorrect;
              const accuracy = answered ? (subject.correct / answered) * 100 : 0;
              return (
                <div key={subject.name}>
                  <div className="tp-row-between tp-small">
                    <span style={{ fontWeight: 600 }}>{subject.name}</span>
                    <b>{answered ? accuracy.toFixed(0) + "%" : "—"}</b>
                  </div>
                  <div className="tp-meter tp-mt-8"><span style={{ width: `${accuracy}%`, background: "var(--tp-brand)" }} /></div>
                  <p className="tp-xs tp-muted tp-mt-8">{subject.correct} of {answered} attempted correct · {subject.unanswered} skipped</p>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="tp-small tp-muted">No subject data recorded for this paper.</p>
        )}
      </section>

      <section className="tp-card tp-card-pad tp-mt-20">
        <div className="tp-row-between" style={{ marginBottom: 14 }}>
          <h3 style={{ fontSize: 17 }}>Topic focus</h3>
          <Link className="tp-link tp-small" href="/app/evolution">Full report</Link>
        </div>
        {topicBreakdown.length ? (
          <div className="tp-grid tp-grid-3">
            {topicBreakdown.slice(0, 3).map((topic) => {
              const answered = topic.correct + topic.incorrect;
              const accuracy = answered ? (topic.correct / answered) * 100 : 0;
              return (
                <div className="tp-progress-row" key={topic.title} style={{ borderBottom: 0, padding: 0 }}>
                  <div className="tp-row-between tp-small">
                    <span style={{ fontWeight: 600 }}>{topic.title}</span>
                    <span className={`tp-pill ${accuracy >= 70 ? "tp-pill-ok" : accuracy >= 40 ? "tp-pill-warn" : "tp-pill-danger"}`}>{answered ? accuracy.toFixed(0) + "% accuracy" : "Unattempted"}</span>
                  </div>
                  <div className="tp-row-between tp-gap-8 tp-wrap" style={{ marginTop: 4 }}>
                    <span className="tp-xs tp-faint">{topic.correct} correct · {topic.incorrect} incorrect · {topic.unanswered} skipped</span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="tp-small tp-muted">No topic data recorded.</p>
        )}
      </section>

      {feedback ? (
        <section className="tp-card tp-card-pad tp-mt-24">
          <div className="tp-row-between" style={{ marginBottom: 12 }}>
            <div>
              <h3 style={{ fontSize: 18 }}>{feedback.headline}</h3>
              <p className="tp-xs tp-faint" style={{ marginTop: 3 }}>
                Built from your recorded answers and the scores above.
              </p>
            </div>
          </div>
          {info.feedbackPending ? <ExamFeedbackStatus attemptId={info.id} /> : null}
          <div className="tp-grid tp-grid-2" style={{ alignItems: "start" }}>
            <div>
              {feedback.strengths.length ? (
                <>
                  <h4 className="tp-label" style={{ marginBottom: 8 }}>What went well</h4>
                  <ul className="tp-stack tp-gap-8" style={{ listStyle: "none", padding: 0, margin: 0 }}>
                    {feedback.strengths.map((item) => (
                      <li className="tp-row tp-gap-8 tp-small" key={item} style={{ alignItems: "flex-start" }}>
                        <span style={{ color: "var(--tp-ok)", marginTop: 1 }}><Icon name="check" size={15} /></span>
                        <span className="tp-muted">{item}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
              {feedback.nextSteps.length ? (
                <>
                  <h4 className="tp-label" style={{ margin: "16px 0 8px" }}>Next steps</h4>
                  <ul className="tp-stack tp-gap-8" style={{ listStyle: "none", padding: 0, margin: 0 }}>
                    {feedback.nextSteps.map((item) => (
                      <li className="tp-row tp-gap-8 tp-small" key={item} style={{ alignItems: "flex-start" }}>
                        <span style={{ color: "var(--tp-brand)", marginTop: 1 }}><Icon name="arrow-right" size={15} /></span>
                        <span className="tp-muted">{item}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </div>
            <div>
              {feedback.focusAreas.length ? (
                <>
                  <h4 className="tp-label" style={{ marginBottom: 8 }}>Focus areas</h4>
                  <div className="tp-stack tp-gap-8">
                    {feedback.focusAreas.map((area) => (
                      <div className="tp-note" key={area.topic}>
                        <strong>{area.topic}</strong>
                        <div style={{ marginTop: 4 }}>{area.why}</div>
                        <div style={{ marginTop: 4, color: "var(--tp-brand)" }}>{area.action}</div>
                      </div>
                    ))}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      <section className="tp-mt-32" id="review">
        <div className="tp-row-between tp-gap-12 tp-wrap" style={{ marginBottom: 14 }}>
          <div>
            <h2 style={{ fontSize: 20 }}>Question review</h2>
            <p>Want notes on a question? Ask EVA to explain it and save the explanation in Notes.</p>
            <p className="tp-xs tp-faint" style={{ marginTop: 4 }}>
              Showing {pageStart + 1}–{Math.min(review.length, pageStart + pageSize)} of {review.length} questions
            </p>
          </div>
        </div>
        <div id="review-start" className="tp-card tp-card-pad" style={{ scrollMarginTop: "5.75rem" }}>
          {pageItems.map((item) => (
            <article tabIndex={-1} className="tp-review-item" id={`answer-${item.id}`} key={item.id}>
              <div className="tp-review-head">
                <span className="tp-review-num">{item.position}</span>
                <div className="tp-grow">
                  <div className="tp-row tp-gap-8 tp-wrap" style={{ marginBottom: 8 }}>
                    <span className="tp-pill">{item.subject}</span>
                    {item.section ? <span className="tp-pill tp-pill-accent">{item.section}</span> : null}
                    {item.topic ? <span className="tp-pill">{item.topic.title}</span> : null}
                    <span className={`tp-pill ${statusPill[item.status] ?? ""}`}>{item.status.toLowerCase()}</span>
                    <span className="tp-pill">{item.marksAwarded > 0 ? `+${item.marksAwarded}` : item.marksAwarded}</span>
                    {item.flagged ? <span className="tp-pill tp-pill-warn"><Icon name="flag" size={12} /> flagged</span> : null}
                  </div>
                  <p className="tp-question-text" style={{ fontSize: 16 }}>{item.text}</p>
                  {item.figureAlt && <img alt={item.figureAlt} src={"/api/questions/"+encodeURIComponent(item.id)+"/figure"} style={{width:"min(100%,360px)"}} />}

                  {item.type==="DRAWING" || item.type==="WRITTEN" ? <div className="tp-stack tp-gap-12">
                    <strong>Your work</strong>
                    {!item.selected[0] ? <p>Not answered</p> : item.type==="WRITTEN"
                      ? <p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{item.selected[0]}</p>
                      : <img alt="Your uploaded work" src={"/api/exam-drawings/"+encodeURIComponent(item.selected[0])}
                          style={{maxWidth:"100%",maxHeight:420,objectFit:"contain"}}/>}
                    {item.evaluation && <aside className="tp-explain"><strong>EVA’s estimate · {item.marksAwarded} marks</strong>
                      <p>{item.evaluation}</p></aside>}
                  </div> : item.type === "NUMERICAL" ? (
                    <div className="tp-note tp-mt-16">
                      <strong>Correct answer:</strong> {item.numericalAnswer ?? "—"}
                      <div style={{ marginTop: 4 }}>
                        <strong>Your answer:</strong> {item.selected[0] ?? "Not answered"}
                      </div>
                    </div>
                  ) : (
                    <div className="tp-options">
                      {item.options.map((option, optionIndex) => {
                        const selected = item.selected.includes(option.id);
                        const status = option.isCorrect ? "correct" : selected ? "wrong" : undefined;
                        return (
                          <div className="tp-option" key={option.id} data-status={status} data-selected={selected && !option.isCorrect}>
                            <span className="tp-option-key">{String.fromCharCode(65 + optionIndex)}</span>
                            <span className="tp-option-text">{option.text}</span>
                            {option.isCorrect ? <span className="tp-pill tp-pill-ok" style={{ marginLeft: "auto" }}>Correct</span> : selected ? <span className="tp-pill tp-pill-danger" style={{ marginLeft: "auto" }}>Your answer</span> : null}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {item.explanation ? (
                    <div className="tp-explain">
                      <strong>{item.type==="DRAWING" || item.type==="WRITTEN" ? "Marking guide" : "Explanation"}</strong>
                      {item.explanation}
                    </div>
                  ) : null}

                  <QuestionNoteActions source={attempt.id} questionId={item.id} note={noteByQuestion.get(item.id)} />
                </div>
              </div>
            </article>
          ))}
        </div>
        {totalPages > 1 ? (
          <div className="tp-row-between tp-gap-12 tp-wrap tp-mt-16">
            <span className="tp-xs tp-faint">Page {page} of {totalPages}</span>
            <ReviewPager page={page} totalPages={totalPages} baseHref={baseHref} />
          </div>
        ) : null}
      </section>

      <div className="tp-note tp-mt-24">
        <Link className="tp-link" href="/app/notes">Open Notes</Link> to read your saved explanations or discuss them with EVA.
      </div>
    </>
  );

  const justSubmitted = attempt.submittedAt &&
    Date.now() - attempt.submittedAt.getTime() < 60_000;
  return justSubmitted
    ? <SubmissionCelebration attemptId={attempt.id}>{results}</SubmissionCelebration>
    : results;
}
