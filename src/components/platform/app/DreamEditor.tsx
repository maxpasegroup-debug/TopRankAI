"use client";
import { earliestExamDate, targetDateHint } from "@/shared/exam-target-date";

import { includedPapers } from "@/shared/daily-workload";
import { PaperCountInput } from "./PaperCountInput";
import { useState, useTransition } from "react";
import { saveDream } from "@/server/actions/studio-dreams";
import {
  levels,
  planWeek,
  reviewMinutes,
  type StudioPlan,
} from "@/shared/studio-plan";
import { PaperGapField } from "./PaperGapField";
import { validPaperGap, validPaperCount } from "@/shared/daily-workload";
import {
  choiceLabel,
  choiceMessage,
  requiredPapers,
  selectedPapers,
  validPaperCodes,
  type StudyExam,
} from "@/shared/paper-choices";
import { PaperChoices } from "../PaperChoices";
import { toast } from "../AppToaster";
import { StudioSelect } from "./StudioSelect";

export function DreamEditor({
  code,
  exam,
  title,
  level,
  date,
  initial,
  paperCodes,
  count,
  startMinutes,
  gapMinutes,
  planning,
  focusOnSave,
  onDone,
}: {
  code: string;
  exam: StudyExam;
  title: string;
  level: (typeof levels)[number];
  date: string;
  initial: StudioPlan;
  paperCodes: string[];
  count: number;
  startMinutes: number;
  gapMinutes: number;
  planning: boolean;
  focusOnSave?: boolean;
  onDone: () => void;
}) {
  const [name, setName] = useState(title),
    [difficulty, setDifficulty] = useState(level),
    [target, setTarget] = useState(date);
  const [papers, setPapers] = useState(count),
    [start, setStart] = useState(
      [Math.floor(startMinutes / 60), startMinutes % 60]
        .map((n) => String(n).padStart(2, "0"))
        .join(":"),
    );
  const [gap, setGap] = useState(gapMinutes);
  const [plan, setPlan] = useState(initial),
    [parts, setParts] = useState(
      selectedPapers(exam.code, exam.parts, {
        partCodes: paperCodes.length ? paperCodes : undefined,
      }).map((p) => p.code),
    );
  const [step, setStep] = useState(0),
    [error, setError] = useState(""),
    [pending, submit] = useTransition();
  const choose = requiredPapers(exam.code, exam.parts).length < exam.parts.length;
  const choiceStep = choiceLabel(exam.code);
  const steps = [
    ...(choose ? [choiceStep] : []),
    "Dream details",
    ...(planning ? ["Daily routine", "Review plan"] : []),
  ];
  const current = steps[step],
    last = step === steps.length - 1;
  function advance() {
    let issue = "";
    if (
      current === "Dream details" &&
      (name.trim().length < 2 ||
        !/^\d{2}:\d{2}$/.test(start))
    )
      issue = "Enter an aspiration and a valid daily start time.";
    if (
      (current === choiceStep || last) &&
      !validPaperCodes(exam.code, exam.parts, { partCodes: parts })
    )
      issue = choiceMessage(exam.code);
    if (
      current === "Daily routine" &&
      (plan.minutes < 15 ||
        plan.minutes > 1440)
    )
      issue =
        "Choose between 15 and 1,440 minutes for daily revision.";
    if (current === "Dream details" && !validPaperCount(papers)) issue = "Enter a positive whole number for papers per day.";
    if (current === "Dream details" && papers > 1 && !validPaperGap(gap)) issue = "Enter a gap between 5 and 1440 minutes.";
    if (current === "Dream details" && (!target || target < earliestExamDate())) issue = targetDateHint;
    setError(issue);
    if (issue) return;
    if (!last) {
      setStep(step + 1);
      return;
    }
    const form = new FormData();
    const [hours, minutes] = start.split(":").map(Number);
    Object.entries({
      code,
      title: name.trim(),
      level: difficulty,
      date: target,
      focus:focusOnSave ? "yes" : "no",
      plan: planning ? "yes" : "no",
      papers: String(papers),
      gap: String(papers > 1 ? gap : gapMinutes),
      start: String(hours * 60 + minutes),
      minutes: String(plan.minutes),
      intensity: plan.intensity,
    }).forEach(([k, v]) => form.set(k, v));
    parts.forEach((p) => form.append("part", p));
    plan.subjects.forEach((s) => form.append("subjects", s));
    submit(async () => {
      try {
        const message = await saveDream("", form);
        if (message) {
          setError(message);
          return;
        }
        onDone();
        toast.success(planning ? "Study plan saved." : "Dream saved.");
      } catch {
        setError("We couldn’t save these changes. Please try again.");
      }
    });
  }
  return (
    <form
      className="studio-form dream-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!pending) advance();
      }}
    >
      <p className="dream-step">
        {exam.shortName || exam.name}
        {steps.length > 1 &&
          " · " + (step + 1) + " of " + steps.length + " · " + current}
      </p>
      <div key={current} className="dream-step-content">
        {current === "Dream details" && (
          <>
            {exam.parts.length > 0 && <p className="dream-paper-summary">
              <strong>{choose ? "Selected" : "Included"}</strong>{" "}
              {exam.parts.filter(p => parts.includes(p.code)).map(p => p.name).join(" · ")}
            </p>}
            <label>
              Aspiration
              <input
                value={name}
                maxLength={120}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <div className="studio-pair">
              <StudioSelect
                label="Difficulty"
                value={difficulty}
                options={levels.map((l) => ({
                  value: l,
                  label: l[0] + l.slice(1).toLowerCase(),
                }))}
                onChange={v => { const level=v as typeof difficulty; if(papers===includedPapers(difficulty)) setPapers(includedPapers(level)); setDifficulty(level); }}
              />
              <label>
                Target date
                <input
                  type="date"
                  required
                  min={earliestExamDate()}
                  aria-describedby="dream-target-help"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                />
                <small id="dream-target-help">{target && target < earliestExamDate() ? "Choose a new target at least 7 days from today to save changes." : targetDateHint}</small>
              </label>
            </div>
            <div className="studio-pair">
                <label>Papers per day
                  <PaperCountInput value={papers} onChange={setPapers} /><small>Suggested for this level: {includedPapers(difficulty)}. Choose your own count.</small>
                </label>
                <label>
                  Daily exam start time (IST)
                  <input
                    type="time"
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                  />
                </label>
              </div>
              {papers > 1 && <PaperGapField value={gap} onChange={setGap} />}
              {exam.guideOnly && !exam.parts.length && <p>Your preferred schedule will be saved. Reminders begin when daily papers are available for this exam.</p>}
          </>
        )}
        {current === choiceStep && (
          <PaperChoices exam={exam} codes={parts} onChange={codes=>{setParts(codes);setError("");}} />
        )}
        {current === "Daily routine" && (
          <>
            <p>Your exam is scheduled every day, including weekends.</p>
            <div className="studio-pair">
              <label>
                Daily revision time (minutes)
                <input
                  type="number"
                  min={15}
                  max={1440}
                  value={plan.minutes}
                  onChange={(e) =>
                    setPlan({ ...plan, minutes: Number(e.target.value) })
                  }
                />
              </label>
            </div>
            <StudioSelect
              label="Planned review after each paper"
              value={plan.intensity}
              options={Object.entries(reviewMinutes).map(([v,minutes]) => ({
                value: v,
                label: minutes + " minutes",
              }))}
              onChange={(v) =>
                setPlan({ ...plan, intensity: v as StudioPlan["intensity"] })
              }
            />
          </>
        )}
        {current === "Review plan" && (
          <>
            {!!exam.subjectNames.length && (
              <fieldset>
                <legend>Priority subjects</legend>
                <div className="studio-checks">
                  {exam.subjectNames.map((s) => (
                    <label key={s}>
                      <input
                        type="checkbox"
                        checked={plan.subjects.includes(s)}
                        onChange={(e) =>
                          setPlan({
                            ...plan,
                            subjects: e.target.checked
                              ? [...plan.subjects, s]
                              : plan.subjects.filter((v) => v !== s),
                          })
                        }
                      />
                      {s}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <div className="dream-week">
              {planWeek(plan).map((row) => (
                <div key={row.day}>
                  <strong>{row.day}</strong>
                  <span>{row.activity}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      {error && (
        <p className="dream-error" role="alert">
          {error}
        </p>
      )}
      <footer>
        {step > 0 && (
          <button
            type="button"
            className="tp-btn tp-btn-ghost"
            disabled={pending}
            onClick={() => {
              setError("");
              setStep(step - 1);
            }}
          >
            Back
          </button>
        )}
        <button className="tp-btn" disabled={pending}>
          {pending
            ? "Saving…"
            : last
              ? planning
                ? "Save plan"
                : "Save dream"
              : "Continue"}
        </button>
      </footer>
    </form>
  );
}
