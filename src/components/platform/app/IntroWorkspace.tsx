"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { trainingPlans } from "@/shared/training-wallet";
import { PrepareExamButton } from "./PrepareExamButton";
import { EvaCompanion } from "@/components/eva/eva-companion";

type Props = {
  exams: { code: string; name: string }[];
  selected?: string;
  prompt?: string;
  attempt: { dailyExamId: string; status: string; title: string } | null;
  used: boolean;
};

export function IntroWorkspace({ exams, selected, prompt, attempt, used }: Props) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [code, setCode] = useState(selected ?? exams[0]?.code ?? "");
  useEffect(() => {
    if (prompt === "welcome" || prompt === "required") dialog.current?.showModal();
  }, [prompt]);

  return <div className="tp-stack tp-gap-20">
    <header className="tp-page-head"><div><div className="tp-eyebrow">My workspace</div>
      <h2>Your first mock</h2><p>Try one timed paper in a selected exam and review your answers with EVA.</p>
    </div></header>
    <section className="tp-card tp-card-pad tp-stack tp-gap-16">
      <div className="tp-row tp-gap-12"><EvaCompanion compact context={{ phase: "welcome" }} /><h2>{attempt ? attempt.title : "Choose your paper"}</h2></div>
      {attempt && <div><Link className="tp-btn" href={`/app/daily/${attempt.dailyExamId}${attempt.status === "SUBMITTED" ? "/result" : ""}`}>{attempt.status === "SUBMITTED" ? "Review my result" : "Resume my mock"}</Link></div>}
      {exams.length > 0 ? <label className="tp-field">Exam
        <select className="tp-input" value={code} onChange={e => setCode(e.target.value)}>{exams.map(exam => <option key={exam.code} value={exam.code}>{exam.name}</option>)}</select></label> :
        <p>Choose an exam with a published practice bank in Dream Book to take your mock.</p>}
      <p>{used ? "You’ve used your introductory mock. Standard or Pro unlocks additional papers across your selected exams." : "Your account includes one introductory paper across all exams and levels. Your attempt begins when you start the timer."}</p>
      <div className="tp-row tp-gap-12 tp-wrap">
        {used ? <button className="tp-btn" onClick={() => dialog.current?.showModal()}>Choose a plan</button> :
          code && <PrepareExamButton code={code} label="Prepare my mock" />}
        <Link className="tp-btn tp-btn-ghost" href="/app/exams">Dream Book</Link><Link className="tp-btn tp-btn-ghost" href="/app/profile">Personal details</Link>
      </div>
    </section>
    <dialog ref={dialog} className="tp-plans-dialog" aria-labelledby="intro-plan-title"
      onClose={() => { if (prompt) router.replace("/app", { scroll: false }); }}>
      <div className="tp-row-between tp-gap-12"><div className="tp-eyebrow">Plans and credits</div><button autoFocus className="tp-btn tp-btn-ghost" onClick={() => dialog.current?.close()}>Close</button></div>
      <h2 id="intro-plan-title">{prompt === "welcome" ? "Your account is ready" : "Continue your preparation"}</h2>
      <p>Choose a monthly plan for daily papers, syllabus study, a planner and performance analytics. You can add credits from your wallet.</p>
      <div className="tp-plan-choice-grid">{Object.entries(trainingPlans).map(([key, plan]) => <article className="tp-card tp-card-pad tp-stack tp-gap-12" key={key}>
        <h3>{plan.name}</h3><strong>₹{plan.rupees.toLocaleString("en-IN")} / month</strong><p>{plan.credits} credits each month</p>
        <ul>{plan.points.map(point => <li key={point}>{point}</li>)}</ul>
        <Link className="tp-btn" href={`/app/subscriptions?plan=${key}`}>Review {plan.name}</Link>
      </article>)}</div>
      {!used && <button className="tp-btn tp-btn-ghost" onClick={() => dialog.current?.close()}>Continue with my introductory mock</button>}
    </dialog>
  </div>;
}
