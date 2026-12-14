"use client";

import { useLayoutEffect, useRef, useState, useTransition } from "react";
import { EvaPortrait } from "@/components/eva/eva-companion";
import { dismissWorkspaceTour } from "@/server/actions/welcome-plans";
import { studentPages, studentTools } from "@/shared/student-navigation";
import { Icon } from "../Icon";
import "./workspace-tour.css";

const destinations = new Map([...studentPages, ...studentTools].map(item => [item.href, item]));
const stops = [
  { title: "Plan your preparation", sections: [
    ["/app", "See your next sitting and catch up on your preparation."],
    ["/app/dream-book", "Choose your exams, set a target date and change your study schedule."],
    ["/app/training", "Prepare a paper, start an exam or revisit a recent attempt."],
  ] },
  { title: "Study and revise", sections: [
    ["/app/notes", "Revisit saved questions and explanations as you revise."],
    ["/app/brain", "Practise focus and memory between study sessions."],
    ["/app/eva", "Ask EVA about a topic or get help understanding a mistake."],
  ] },
  { title: "Follow your progress", sections: [
    ["/app/evolution", "Compare your results and see how your accuracy changes over time."],
    ["/app/rank", "Take part in the weekly ranking test and see the leaderboard."],
    ["/app/achievements", "See the milestones you’ve earned and what unlocks the next one."],
  ] },
  { title: "Manage your account", sections: [
    ["/app/subscriptions", "Compare plans, check your credit balance and top up."],
    ["/app/referrals", "Find your invite link and track referral rewards."],
    ["/app/settings", "Update your details, send feedback or report a problem."],
  ] },
] as const;

export function WorkspaceTour() {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(0);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const stop = stops[step];
  useLayoutEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }); }, [step]);
  function finish() {
    if (pending) return;
    setError("");
    start(async () => {
      try { await dismissWorkspaceTour(); }
      catch { setError("Your tour progress couldn’t be saved. Please try again."); }
    });
  }
  return <dialog ref={dialog} className="workspace-tour" aria-labelledby="workspace-tour-title"
    onCancel={event => { event.preventDefault(); finish(); }}>
    <div className="workspace-tour-head"><EvaPortrait decorative mood="encouraging" />
      <span id="workspace-tour-title">Workspace tour</span>
      <button type="button" className="tp-btn tp-btn-ghost tp-btn-sm" onClick={finish} disabled={pending} aria-label="Close tour"><Icon name="x" size={16} />Close</button>
    </div>
    <div className="workspace-tour-body"><small>Step {step + 1} of {stops.length}</small>
      <h2 ref={heading} tabIndex={-1}>{stop.title}</h2>
      <ul>{stop.sections.map(([href, description]) => {
        const item = destinations.get(href)!;
        return <li key={href}><span className="workspace-tour-symbol"><Icon name={item.icon} size={20} /></span>
          <div><strong>{item.label}</strong><p>{description}</p></div></li>;
      })}</ul>
      {error && <p role="alert">{error}</p>}
    </div>
    <footer>{step > 0 && <button type="button" className="tp-btn tp-btn-ghost" onClick={() => setStep(step - 1)} disabled={pending}>Back</button>}
      <button type="button" className="tp-btn" disabled={pending} onClick={() => step === stops.length - 1 ? finish() : setStep(step + 1)}>
        {pending ? "Closing…" : step === stops.length - 1 ? "Finish tour" : "Next"}<Icon name="arrow-right" size={16} /></button>
    </footer>
  </dialog>;
}
