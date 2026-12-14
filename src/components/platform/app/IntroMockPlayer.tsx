"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { recordIntroResponse, submitIntroductoryMock } from "@/server/actions/introductory-mock";

type Question = { text: string; subject: string; options: string[] };
export function IntroMockPlayer({ questions, initialAnswers, initialRevision, remainingMs }: {
  questions: Question[]; initialAnswers: number[]; initialRevision: number; remainingMs: number;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState(initialAnswers);
  const [revision, setRevision] = useState(initialRevision);
  const [index, setIndex] = useState(Math.max(0, initialAnswers.indexOf(-1)));
  const [seconds, setSeconds] = useState(Math.ceil(remainingMs / 1000));
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  useEffect(() => {
    const end = performance.now() + remainingMs;
    const tick = () => {
      const left = Math.max(0, Math.ceil((end - performance.now()) / 1000));
      setSeconds(left);
      if (!left) { clearInterval(timer); router.refresh(); }
    };
    const timer = setInterval(tick, 300);
    return () => clearInterval(timer);
  }, [remainingMs, router]);

  function choose(choice: number) {
    setMessage("");
    start(async () => {
      try {
        const result = await recordIntroResponse(revision, index, choice);
        if (!result.ok) { setMessage("Your paper changed in another tab. Reopening your saved answers…"); router.refresh(); return; }
        setAnswers(current => current.map((answer, i) => i === index ? choice : answer));
        setRevision(revision + 1);
      } catch { setMessage("Your answer could not be saved. Choose it again to retry."); }
    });
  }
  function submit() {
    start(async () => {
      try { await submitIntroductoryMock(); router.refresh(); }
      catch { setMessage("Your saved answers are safe. Try submitting again."); }
    });
  }
  const q = questions[index];
  return <section className="tp-card tp-card-pad tp-stack tp-gap-16">
    <div className="tp-row-between tp-wrap tp-gap-12"><strong>Question {index + 1} of {questions.length}</strong>
      <span aria-label="Time remaining" className="tp-pill">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span></div>
    <p className="tp-small tp-muted">{q.subject}</p>
    <h2 id="intro-question">{q.text}</h2>
    <fieldset className="intro-options" disabled={pending || !seconds} aria-labelledby="intro-question">
      {q.options.map((option, i) => <label key={option}><input type="radio" name="intro-choice"
        checked={answers[index] === i} onChange={() => choose(i)} /><span>{option}</span></label>)}
    </fieldset>
    <p className="tp-small" role="status">{message || (pending ? "Saving…" : `${answers.filter(value => value >= 0).length} of ${questions.length} answered`)}</p>
    <div className="tp-row-between tp-wrap tp-gap-12"><button className="tp-btn tp-btn-ghost" disabled={pending || !index} onClick={() => setIndex(index - 1)}>Previous</button>
      {index + 1 < questions.length
        ? <button className="tp-btn" disabled={pending} onClick={() => setIndex(index + 1)}>Next question</button>
        : <button className="tp-btn" disabled={pending || !seconds} onClick={submit}>Submit mock</button>}</div>
  </section>;
}
