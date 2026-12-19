"use client";
import { advanceAdaptiveItem } from "@/server/actions/adaptive-paper";
import { scoreReplay } from "@/server/actions/replay";
import { pageWindow } from "@/shared/page-window";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Icon } from "../Icon";
import { confirmAction, toast } from "../AppToaster";
import { clearSubmission, rememberSubmission, SubmissionCelebration, TimerNotice, type TimerNoticeData } from "./TimerNotice";
import { EvaCompanion } from "@/components/eva/assessment/eva-companion";
import { EvaPaperQuestion, type PaperQuestion } from "@/components/eva/assessment/EvaPaperQuestion";
import "@/components/eva/assessment/assessment.css";
import { savePaperDraft, submitExamAttempt } from "@/server/actions/platform";

const PALETTE_PAGE_SIZE = 25;

type AnswerState = { selected: string[]; flagged: boolean; timeSpentSeconds: number };

const TIME_WARNINGS = [
  { seconds: 600, level: "info" as const, title: "10 minutes left", detail: "Check which questions are still unanswered." },
  { seconds: 300, level: "warn" as const, title: "5 minutes left", detail: "Finish this question, then check your flags." },
  { seconds: 60, level: "danger" as const, title: "1 minute left", detail: "One last check before automatic submission." },
  { seconds: 30, level: "danger" as const, title: "30 seconds left", detail: "No penalty for skipped questions." },
  { seconds: 5, level: "critical" as const, title: "5 seconds left", detail: "Scoring starts in a moment." },
];

export function DailyPlayer({
  dailyExamId,
  attemptId,
  initialDraft, initialIndex, initialRevision, block,
  paper,
  remainingSeconds,
  durationMinutes,
  totalMarks,
  practice,
}: {
  block?: { adaptive?:boolean; number: number; count: number; previousAnswers: number; total: number };
  practice?: { expiresAt: number | null; objectiveOnly?:boolean };
  dailyExamId: string;
  attemptId: string;
  initialDraft: (AnswerState & { questionId: string })[];
  initialIndex: number;
  initialRevision: number;
  paper: PaperQuestion[];
  remainingSeconds: number;
  durationMinutes: number;
  totalMarks: number;
}) {
  const router = useRouter();
  const [uploading,setUploading]=useState(false);
  const adaptive=!!block?.adaptive && block.number>1;
  const moreBlocks = !!block && block.number < block.count;
  const [result, setResult] = useState<Awaited<ReturnType<typeof scoreReplay>>>(null);
  const [expired, setExpired] = useState(false);
  const practiceOnly = !!practice;
  const questionTop = useRef<HTMLDivElement>(null);
  const showQuestion = () => requestAnimationFrame(() => {
    questionTop.current?.focus({ preventScroll: true });
    questionTop.current?.scrollIntoView({ behavior: "instant", block: "start" });
  });
  const expiresAt = practice?.expiresAt;
  useEffect(() => {
    if (!expiresAt) return;
    const timer = setTimeout(() => setExpired(true), Math.max(0, expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [expiresAt]);
  const [pending, startTransition] = useTransition();
  const [remaining, setRemaining] = useState(remainingSeconds);
  const [index, setIndex] = useState(initialIndex);
  const revision = useRef(initialRevision);
  const queue = useRef<Promise<boolean>>(Promise.resolve(true));
  const [saving, setSaving] = useState(false);
  const navigating = useRef(false);
  const [syncing, setSyncing] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [sectionTarget, setSectionTarget] = useState<number | null>(null);
  const enteredSections = useRef(new Set([paper[initialIndex]?.section, ...paper.filter(q => initialDraft.some(a => a.questionId === q.id && a.selected.length)).map(q => q.section)]));
  const [reveal, setReveal] = useState({ id: "", active: false });
  const onReveal = useCallback((id: string, active: boolean) => setReveal({ id, active }), []);
  const [answers, setAnswers] = useState<Record<string, AnswerState>>(() => {
    const initial: Record<string, AnswerState> = {};
    for (const question of paper) initial[question.id] = { selected: [], flagged: false, timeSpentSeconds: 0 };
    for (const { questionId, ...state } of initialDraft) if (initial[questionId]) initial[questionId] = state;
    return initial;
  });
  const [hydrated, setHydrated] = useState(false);
  const [palettePage, setPalettePage] = useState(Math.floor(initialIndex / PALETTE_PAGE_SIZE));
  const [timeNotice, setTimeNotice] = useState<TimerNoticeData | null>(null);
  const noticeSeq = useRef(0);
  const previousRemaining = useRef(remainingSeconds);
  const submittedRef = useRef(false);
  const questionEnteredAt = useRef(Date.now());
  const storageKey = practiceOnly ? "toprank_replay_" + dailyExamId : "toprank_attempt_" + attemptId + (block ? "_" + block.number : "");
  const replayDeadline = useRef(0);

  useEffect(() => {
    if (practiceOnly) replayDeadline.current = Date.now() + remainingSeconds * 1000;
    try {
      const raw = (practiceOnly ? window.sessionStorage : window.localStorage).getItem(storageKey);
      if (raw) {
        const saved = JSON.parse(raw) as { answers?: Record<string, AnswerState>; index?: number; revision?: number; deadline?: number };
        if (practiceOnly && saved.deadline && Number.isFinite(saved.deadline)) {
          replayDeadline.current = Math.min(saved.deadline, replayDeadline.current);
          setRemaining(Math.max(0, Math.ceil((replayDeadline.current - Date.now()) / 1000)));
        }
        if ((saved.revision ?? 0) !== initialRevision) { setHydrated(true); return; }
        const valid = new Set(paper.map((question) => question.id));
        if (saved.answers) {
          setAnswers((current) => {
            const next = { ...current };
            for (const [id, state] of Object.entries(saved.answers ?? {})) {
              if (!valid.has(id) || !state || !Array.isArray(state.selected)) continue;
              next[id] = {
                selected: state.selected.map(String),
                flagged: Boolean(state.flagged),
                timeSpentSeconds: Number(state.timeSpentSeconds) || 0,
              };
            }
            return next;
          });
        }
        if (typeof saved.index === "number") {
          const restored = Math.max(0, Math.min(paper.length - 1, saved.index));
          enteredSections.current.add(paper[restored]?.section);
          setIndex(restored);
          setPalettePage(Math.floor(restored / PALETTE_PAGE_SIZE));
        }
      }
    } catch {
      // A corrupt local snapshot should never block the paper.
    }
    setHydrated(true);
  }, [storageKey, paper, initialRevision, practiceOnly, remainingSeconds]);

  useEffect(() => {
    if (!hydrated || submittedRef.current || expired) return;
    try {
      const storage = practiceOnly ? window.sessionStorage : window.localStorage;
      storage.setItem(storageKey, JSON.stringify({ answers, index, revision: revision.current, deadline: replayDeadline.current }));
    } catch {
      // Storage can be unavailable in private mode; the paper still works for this session.
    }
  }, [answers, index, hydrated, storageKey, practiceOnly, expired]);


  const current = paper[index];

  const answeredCount = useMemo(
    () => paper.filter((question) => (answers[question.id]?.selected.length ?? 0) > 0).length,
    [answers, paper],
  );
  const flaggedCount = useMemo(
    () => paper.filter((question) => answers[question.id]?.flagged).length,
    [answers, paper],
  );
  const palettePageCount = Math.max(1, Math.ceil(paper.length / PALETTE_PAGE_SIZE));
  const paletteStart = palettePage * PALETTE_PAGE_SIZE;
  const paletteEnd = Math.min(paper.length, paletteStart + PALETTE_PAGE_SIZE);
  const paletteQuestions = paper.slice(paletteStart, paletteEnd);

  const submit = useCallback(
    (auto: boolean) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      const payload = paper.map((question) => {
        const state = answers[question.id];
        return {
          questionId: question.id,
          selected: state?.selected ?? [],
          timeSpentSeconds: state?.timeSpentSeconds ?? 0,
          flagged: state?.flagged ?? false,
        };
      });
      startTransition(async () => {
        if (practiceOnly) {
          try {
            const scored = await scoreReplay(dailyExamId, payload);
            if (!scored) setExpired(true);
            else setResult(scored);
            try { window.sessionStorage.removeItem(storageKey); } catch { /* Optional. */ }
          } catch {
            submittedRef.current = false;
            if (auto) setTimeNotice(null);
            setSaveError("Couldn’t score this practice. Check your connection and try again.");
            toast.error("Couldn’t score this practice.");
          }
          return;
        }
        await queue.current;
        rememberSubmission(attemptId);
        const result = await submitExamAttempt(attemptId, payload, revision.current).catch(() => ({
          ok: false as const, message: "Could not reach TopRank. Your saved paper is still available. Please retry.",
        }));
        if (!result.ok) {
          clearSubmission(attemptId);
          submittedRef.current = false;
          if (auto) { setTimeNotice(null); setSaveError(result.message); }
          toast.error(result.message);
          return;
        }
        try {
          window.localStorage.removeItem(storageKey);
        } catch {
          // Ignore storage cleanup failures.
        }
        router.replace(`/app/daily/${dailyExamId}/result`);
      });
    },
    [answers, attemptId, dailyExamId, paper, router, storageKey, practiceOnly],
  );

  async function confirmSubmit() {
    if (uploading || pending || navigating.current || submittedRef.current) return;
    if (moreBlocks && adaptive) {
      navigating.current=true;
      setSaving(true);
      if (await persist(0,answers)) {
        try {
          if (await advanceAdaptiveItem(attemptId,current.id,revision.current)) {
            try { window.localStorage.removeItem(storageKey); } catch { /* Optional. */ }
            router.refresh();
            return;
          }
          setSaveError("This question has changed. Reload to continue.");
          router.refresh();
        } catch { setSaveError("Could not open the next question. Try again."); }
      }
      navigating.current=false;
      setSaving(false);
      return;
    }
    if (moreBlocks) { void advance(0); return; }
    const confirmed = await confirmAction({
      title: "Submit this paper?",
      description: practiceOnly ? "Your practice score is temporary. This won’t update My Evolution or your original result." : `You answered ${answeredCount+(block?.previousAnswers ?? 0)} of ${block?.total ?? paper.length} questions and flagged ${flaggedCount}${block ? " in this section" : ""}. Submitting locks your answers for marking.`,
      confirmLabel: "Submit and score",
      cancelLabel: "Keep working",
    });
    if (confirmed) submit(false);
  }

  useEffect(() => {
    if (result || expired) return;
    const deadline = practiceOnly ? replayDeadline.current : Date.now() + remainingSeconds * 1000;
    const timer = window.setInterval(() => {
      const left = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [remainingSeconds, result, expired, practiceOnly]);

  useEffect(() => {
    const previous = previousRemaining.current;
    previousRemaining.current = remaining;
    if (submittedRef.current || previous === remaining) return;

    if (remaining === 0) {
      noticeSeq.current += 1;
      setTimeNotice({
        id: noticeSeq.current,
        level: "over",
        seconds: 0,
        title: moreBlocks ? "Section complete" : "Time is up",
        detail: adaptive && moreBlocks ? "Opening the next question…" : moreBlocks ? "Opening the next section…" : "Scoring your paper now.",
      });
      return;
    }

    const crossed = TIME_WARNINGS.filter((warning) => previous > warning.seconds && remaining <= warning.seconds);
    if (!crossed.length) return;
    // Tiers run high to low, so the last crossed tier is the most urgent one.
    const warning = crossed[crossed.length - 1];
    noticeSeq.current += 1;
    setTimeNotice({ id: noticeSeq.current, ...warning, ...(moreBlocks ? {detail:"This section will close automatically."} : {}) });
    if (warning.seconds <= 60 && typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(warning.seconds <= 5 ? [90, 60, 90] : 110);
    }
  }, [remaining]);

  useEffect(() => {
    if (!timeNotice || timeNotice.level === "over") return;
    const timer = window.setTimeout(() => setTimeNotice(null), 6500);
    return () => window.clearTimeout(timer);
  }, [timeNotice]);

  useEffect(() => {
    if (remaining !== 0 || expired || result) return;
    if (moreBlocks) {
      try { window.localStorage.removeItem(storageKey); } catch { /* Optional cache */ }
      router.refresh();
      const retry = window.setInterval(() => router.refresh(), 3000);
      return () => window.clearInterval(retry);
    }
    // Let the closing notice animate before the result opens. The question area is
    // locked at zero, so nobody can answer while this short pause runs.
    const timer = window.setTimeout(() => void submit(true), 1500);
    return () => window.clearTimeout(timer);
  }, [remaining, submit, expired, result, moreBlocks, router, storageKey]);

  function persist(target: number, snapshot: typeof answers) {
    if (practiceOnly) return Promise.resolve(true);
    const payload = paper.map(q => ({ questionId: q.id, ...snapshot[q.id] }));
    const task = queue.current.then(async () => {
      try {
        const result = await savePaperDraft(attemptId, revision.current, target, payload);
        if (!result.ok) { setSaveError(result.message); return false; }
        revision.current = result.revision;
        setSaveError("");
        return true;
      } catch {
        setSaveError("Your answers are still here. Check your connection and try saving again.");
        return false;
      }
    });
    queue.current = task;
    return task;
  }

  // Save choices immediately. Group keystrokes, and flush the text when switching apps.
  const lastSnapshot = useRef(answers);
  const syncId = useRef(0);
  useEffect(() => {
    if (practiceOnly || !hydrated || navigating.current || submittedRef.current || answers === lastSnapshot.current) return;
    const id = ++syncId.current;
    setSyncing(true);
    function sync() {
      if (answers === lastSnapshot.current || submittedRef.current || navigating.current) return;
      lastSnapshot.current = answers;
      void persist(index, answers).finally(() => {
        if (id === syncId.current) setSyncing(false);
      });
    }
    if (!["WRITTEN", "NUMERICAL"].includes(paper[index]?.type)) {
      sync();
      return;
    }
    const timer = window.setTimeout(sync, 300);
    const flush = () => { if (document.hidden) sync(); };
    document.addEventListener("visibilitychange", flush);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", flush);
    };
  }, [answers, index, hydrated, practiceOnly]);

  async function advance(target: number) {
    if (uploading || navigating.current || submittedRef.current || remaining === 0) return;
    navigating.current = true;
    setSaving(true);
    const elapsed = Math.max(0, Math.round((Date.now() - questionEnteredAt.current) / 1000));
    const snapshot = { ...answers, [current.id]: { ...answers[current.id],
      timeSpentSeconds: Math.min(86400, answers[current.id].timeSpentSeconds + elapsed) } };
    const ok = await persist(target, snapshot);
    setSyncing(false);
    if (ok) {
      lastSnapshot.current = snapshot;
      setAnswers(snapshot);
      questionEnteredAt.current = Date.now();
      enteredSections.current.add(paper[target].section);
      setIndex(target);
      showQuestion();
      setSectionTarget(null);
      setPalettePage(Math.floor(target / PALETTE_PAGE_SIZE));
    }
    setSaving(false);
    navigating.current = false;
  }

  function goTo(next: number) {
    if (uploading || navigating.current || submittedRef.current || remaining === 0) return;
    const target = Math.max(0, Math.min(paper.length - 1, next));
    if (!enteredSections.current.has(paper[target].section)) { setSectionTarget(target); showQuestion(); }
    else void advance(target);
  }

  function choose(question: PaperQuestion, optionId: string) {
    setAnswers((state) => {
      const existing = state[question.id] ?? { selected: [], flagged: false, timeSpentSeconds: 0 };
      if (question.type === "MULTIPLE_CHOICE") {
        const selected = existing.selected.includes(optionId)
          ? existing.selected.filter((id) => id !== optionId)
          : [...existing.selected, optionId];
        return { ...state, [question.id]: { ...existing, selected } };
      }
      return { ...state, [question.id]: { ...existing, selected: [optionId] } };
    });
  }

  function setNumerical(question: PaperQuestion, value: string) {
    setAnswers((state) => {
      const existing = state[question.id] ?? { selected: [], flagged: false, timeSpentSeconds: 0 };
      return { ...state, [question.id]: { ...existing, selected: value.trim() ? [value] : [] } };
    });
  }

  function toggleFlag() {
    if (!current) return;
    setAnswers((state) => ({
      ...state,
      [current.id]: { ...state[current.id], flagged: !state[current.id]?.flagged },
    }));
  }

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const locked = remaining === 0;

  if (!current) return null;
  if (expired) return <section className="studio-panel">
    <h2>This practice has ended</h2>
    <p>The replay window has closed or this paper is no longer available. Your original results are still in History.</p>
    <a className="studio-action" href="/app/training?view=history">View history</a>
  </section>;
  if (result) {
    const counts = (status: string) => result.review.filter(r => r.status === status).length;
    const review = new Map(result.review.map(r => [r.id, r]));
    const results = <div className="studio-stack">
      <section className="studio-panel">
        <h2>Practice score · {result.marks}/{totalMarks}</h2>
        <p>{counts("CORRECT")} correct · {counts("INCORRECT")} incorrect · {counts("UNANSWERED")} unanswered</p>
        <p>0 credits used. This score won’t appear in History or My Evolution.</p>
        <div className="tp-row tp-wrap tp-gap-8">
          <a className="studio-action" href={"/app/training/redo/" + dailyExamId}>Try again</a>
          <a className="studio-action" href="/app/training?view=redo">Back to training</a>
        </div>
      </section>
      <section className="studio-panel"><h2>Review your answers</h2>
        {paper.map(q => {
          const item = review.get(q.id)!;
          const selected = answers[q.id].selected;
          const value = q.type === "NUMERICAL" ? selected[0] : q.options.filter(o => selected.includes(o.id)).map(o => o.code + ". " + o.text).join(", ");
          return <details key={q.id} className="tp-mt-16">
            <summary style={{ cursor: "pointer" }}>Question {q.position} · {item.status.toLowerCase()}</summary>
            <p>{q.text}</p><p>Your answer · {value || "Unanswered"}</p><strong>Correct answer · {item.correct}</strong>
            {item.explanation && <p>{item.explanation}</p>}
          </details>;
        })}
      </section>
    </div>;
    return <SubmissionCelebration>{results}</SubmissionCelebration>;
  }

  return (
    <div className="tp-player" data-locked={locked ? "true" : undefined}>
      <div className="tp-stack tp-gap-16">
        <div ref={questionTop} tabIndex={-1} className="tp-card tp-card-pad" style={{ padding: "14px 18px", scrollMarginTop: "6rem" }}>
          <div className="tp-row-between" style={{ flexWrap: "wrap", gap: 10 }}>
            <div className="tp-row tp-gap-8 tp-wrap">
              <span className="tp-pill tp-pill-brand">Question {index + 1} of {paper.length}</span>
              <span className="tp-pill">{current.subject}</span>
              <span className="tp-pill tp-capitalize">{current.difficulty.toLowerCase()}</span>
            </div>
            <div className="tp-row tp-gap-8">
              <span className="tp-timer" data-urgent={remaining <= 60} data-critical={remaining <= 30}>
                <Icon name="clock" size={14} /> {minutes}:{String(seconds).padStart(2, "0")}
              </span>
              <button
                type="button"
                className="tp-btn tp-btn-accent tp-btn-sm"
                onClick={() => void confirmSubmit()}
                disabled={pending || locked || uploading}
              >
                {moreBlocks ? adaptive ? "Next question" : "Review section" : pending ? "Scoring…" : "Submit"}
              </button>
            </div>
          </div>
          {block && <p role="status" className="tp-small tp-mt-8">{adaptive ? "Part B · Question "+(block.number-1)+" of "+(block.count-1)+" · 108 seconds each. You cannot return to an earlier question." : block.adaptive ? "Part A · Attach your work before Part B starts automatically." : <>Timed section {block.number} of {block.count} · {moreBlocks ? "Review these answers before the next section opens automatically." : "Last section. Submit to finish the paper."}</>}</p>}
          {practice && <p className="tp-small tp-muted tp-mt-8">Free practice · No effect on My Evolution. Return in this tab to resume. The clock keeps running.</p>}
          {locked && saveError && <button className="studio-action" disabled={pending} onClick={() => submit(true)}>Retry scoring</button>}
          <div className="tp-meter tp-mt-16"><span style={{ width: `${((index + 1) / paper.length) * 100}%` }} /></div>
        </div>

        <div className="tp-question-strip" aria-label="Question navigator">
          <div className="tp-question-strip-head">
            <span className="tp-question-strip-title"><Icon name="layers" size={13} /> Questions</span>
            <span className="tp-question-strip-count">{answeredCount}/{paper.length} answered</span>
          </div>
          <div className="tp-question-strip-row">
            {paper.length > 1 ? (
              <button
                type="button"
                className="tp-strip-arrow"
                onClick={() => goTo(index - 1)}
                disabled={index === 0 || locked || saving}
                aria-label="Previous question"
              >
                <Icon name="arrow-left" size={13} />
              </button>
            ) : null}
            <div className="tp-question-strip-chips">
              {pageWindow(index + 1, paper.length).map((value, offset) => {
                if (value === "gap") return <span className="tp-pager-gap" key={"gap-" + offset} aria-hidden="true">…</span>;
                const questionIndex = value - 1;
                const question = paper[questionIndex];
                const state = answers[question.id];
                const chipState = questionIndex === index
                  ? "current"
                  : state?.flagged
                    ? "flagged"
                    : (state?.selected.length ?? 0) > 0
                      ? "answered"
                      : "unanswered";
                return (
                  <button
                    type="button"
                    key={question.id}
                    className="tp-strip-chip"
                    data-state={chipState}
                    onClick={() => goTo(questionIndex)}
                    aria-current={questionIndex === index ? "true" : undefined}
                    aria-label={`Question ${questionIndex + 1}${chipState === "answered" ? ", answered" : ""}${chipState === "flagged" ? ", flagged" : ""}`}
                  >
                    {questionIndex + 1}
                  </button>
                );
              })}
            </div>
            {paper.length > 1 ? (
              <button
                type="button"
                className="tp-strip-arrow"
                onClick={() => goTo(index + 1)}
                disabled={index === paper.length - 1 || locked || saving}
                aria-label="Next question"
              >
                <Icon name="arrow-right" size={13} />
              </button>
            ) : null}
          </div>
          <p className="tp-question-strip-meta">
            Question {index + 1} of {paper.length}
            {!practiceOnly && <span aria-live="polite"> · {saveError ? "Not synced" : syncing || saving ? "Saving…" : "Saved"}</span>}
          </p>
        </div>

        <section className="tp-eva-assessment" aria-label="EVA exam session" data-reminder={Boolean(timeNotice)}>
          {timeNotice && <TimerNotice key={timeNotice.id} notice={timeNotice} onDismiss={() => setTimeNotice(null)} />}
          <div className="career10 c10-experience"><div className="c10-experience-layout">
            <EvaCompanion context={{ phase: pending ? "submitting" : saving ? "saving" : sectionTarget !== null ? "section" : "question",
              questionKey: current.id, sectionTitle: current.section,
              selectionKey: answers[current.id]?.selected.length ? current.id + ":" + answers[current.id].selected.join(",") : undefined }}
              speaking={sectionTarget === null && reveal.id === current.id && reveal.active && !saving && !pending} />
            <div className="c10-conversation">
              {saveError && <p role="alert" className="tp-eva-save-error">{saveError}</p>}
              {sectionTarget !== null ? <div className="c10-conversation-card">
                <h2>Ready for {paper[sectionTarget].section}?</h2>
                <p role="status">{saving ? "EVA is saving your progress and opening the section…" : "Your next section is ready. The paper timer continues."}</p>
                <div className="c10-question-controls"><button className="c10-back-button" disabled={saving || locked} onClick={() => setSectionTarget(null)}>Back</button>
                  <button className="c10-next-button" disabled={saving || locked} onClick={() => void advance(sectionTarget)}>Yes, continue</button></div>
              </div> : hydrated && <EvaPaperQuestion onUploadChange={setUploading} attemptId={practiceOnly ? undefined : attemptId} adaptive={adaptive} moreBlocks={moreBlocks} key={current.id} question={current} index={index} total={paper.length}
                selected={answers[current.id]?.selected ?? []} flagged={answers[current.id]?.flagged ?? false}
                saving={saving} locked={locked || saving || pending} onRevealChange={onReveal}
                onSelect={id => choose(current, id)} onNumber={value => setNumerical(current, value)}
                onFlag={toggleFlag} onBack={() => goTo(index - 1)} onNext={() => index === paper.length - 1 ? void confirmSubmit() : goTo(index + 1)} />}
            </div>
          </div></div>
        </section>
      </div>

      <aside className="tp-card tp-card-pad tp-palette">
        <div className="tp-row-between tp-palette-head">
          <h3 style={{ fontSize: 15 }}>Question palette</h3>
          <span className="tp-xs tp-faint">{answeredCount}/{paper.length}</span>
        </div>
        <div className="tp-xs tp-faint tp-palette-head" style={{ marginTop: 2 }}>{totalMarks} total marks · {durationMinutes} min</div>
        <div className="tp-palette-grid">
          {paletteQuestions.map((question, offset) => {
            const questionIndex = paletteStart + offset;
            const state = answers[question.id];
            const paletteState = questionIndex === index
              ? "current"
              : state?.flagged
                ? "flagged"
                : (state?.selected.length ?? 0) > 0
                  ? "answered"
                  : "unanswered";
            return (
              <button
                type="button"
                key={question.id}
                className="tp-palette-key"
                data-state={paletteState}
                onClick={() => goTo(questionIndex)}
                aria-label={`Question ${questionIndex + 1}${paletteState === "answered" ? ", answered" : ""}${paletteState === "flagged" ? ", flagged" : ""}`}
              >
                {questionIndex + 1}
              </button>
            );
          })}
        </div>

        {palettePageCount > 1 ? (
          <div className="tp-palette-pager">
            <div className="tp-pager tp-mt-12">
              <button
                type="button"
                className="tp-pager-link"
                onClick={() => setPalettePage((page) => Math.max(0, page - 1))}
                disabled={palettePage === 0}
                aria-label="Previous palette page"
              >
                <Icon name="arrow-left" size={13} />
              </button>
              {pageWindow(palettePage + 1, palettePageCount).map((number, offset) => number === "gap" ? <span aria-hidden="true" className="tp-pager-gap" key={"gap-" + offset}>…</span> : (
                <button
                  type="button"
                  key={number}
                  className="tp-pager-link"
                  data-active={number === palettePage + 1}
                  onClick={() => setPalettePage(number - 1)}
                  aria-label={`Palette page ${number}`}
                  aria-current={number === palettePage + 1 ? "page" : undefined}
                >
                  {number}
                </button>
              ))}
              <button
                type="button"
                className="tp-pager-link"
                onClick={() => setPalettePage((page) => Math.min(palettePageCount - 1, page + 1))}
                disabled={palettePage === palettePageCount - 1}
                aria-label="Next palette page"
              >
                <Icon name="arrow-right" size={13} />
              </button>
            </div>
            <p className="tp-xs tp-faint tp-mt-8">
              Questions {paletteStart + 1}–{paletteEnd} of {paper.length}
            </p>
          </div>
        ) : null}

        <div className="tp-stack tp-gap-8 tp-mt-16">
          <div className="tp-row tp-gap-8 tp-xs tp-muted"><span className="tp-pill tp-pill-ok" style={{ width: 14, height: 14, padding: 0, borderRadius: 4 }} /> Answered</div>
          <div className="tp-row tp-gap-8 tp-xs tp-muted"><span className="tp-pill tp-pill-warn" style={{ width: 14, height: 14, padding: 0, borderRadius: 4 }} /> Flagged</div>
          <div className="tp-row tp-gap-8 tp-xs tp-muted"><span className="tp-pill" style={{ width: 14, height: 14, padding: 0, borderRadius: 4 }} /> Not answered</div>
        </div>

        <button type="button" className="tp-btn tp-btn-accent tp-btn-block tp-mt-16" onClick={() => void confirmSubmit()} disabled={pending || locked || uploading}>
          {moreBlocks ? adaptive ? "Next question" : "Review section" : pending ? "Scoring…" : "Submit paper"}
        </button>
        <p className="tp-xs tp-faint tp-mt-8" style={{ lineHeight: 1.5 }}>
          {practice ? practice.objectiveOnly ? "This replay covers objective questions only. Your original written and creative work stays in your results." : "Practice only. Unanswered questions carry no penalty." : <>Your paper is submitted automatically after {durationMinutes} minutes. Unanswered questions carry no penalty.
          Saved answers follow your account. Leaving the paper keeps the timer running.</>}
        </p>
      </aside>
    </div>
  );
}
