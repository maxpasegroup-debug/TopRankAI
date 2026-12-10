"use client";
import { useState, useTransition } from "react";
import { saveDream } from "@/server/actions/studio-dreams";
import {
  levels,
  weekdays,
  planWeek,
  sessionMinutes,
  type StudioPlan,
} from "@/shared/studio-plan";
import { includedPapers } from "@/shared/daily-workload";
import {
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
  paid,
  cap,
  planning,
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
  paid: boolean;
  cap: number;
  planning: boolean;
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
  const [plan, setPlan] = useState(initial),
    [parts, setParts] = useState(
      selectedPapers(exam.code, exam.parts, {
        partCodes: paperCodes.length ? paperCodes : undefined,
      }).map((p) => p.code),
    );
  const [step, setStep] = useState(0),
    [error, setError] = useState(""),
    [pending, submit] = useTransition();
  const limit = paid ? cap : Math.min(cap, includedPapers(difficulty));
  const steps = [
    "Dream details",
    ...(exam.parts.length && !exam.guideOnly ? ["Exam papers"] : []),
    ...(planning ? ["Study week", "Review plan"] : []),
  ];
  const current = steps[step],
    last = step === steps.length - 1;
  function advance() {
    let issue = "";
    if (
      current === "Dream details" &&
      (name.trim().length < 2 ||
        (!exam.guideOnly && !/^\d{2}:\d{2}$/.test(start)))
    )
      issue = "Enter an aspiration and a valid daily start time.";
    if (
      current === "Exam papers" &&
      !validPaperCodes(exam.code, exam.parts, { partCodes: parts })
    )
      issue = "Select the papers you want to practise.";
    if (
      current === "Study week" &&
      (!plan.days.length ||
        plan.minutes < 15 ||
        plan.minutes > 720 ||
        plan.frequency < 1 ||
        plan.frequency > plan.days.length ||
        plan.minutes < sessionMinutes(plan, exam.dailyTestMinutes))
    )
      issue =
        "Choose enough study days and minutes for your practice sessions.";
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
      plan: planning ? "yes" : "no",
      papers: String(papers),
      start: String(hours * 60 + minutes),
      minutes: String(plan.minutes),
      frequency: String(plan.frequency),
      intensity: plan.intensity,
      paperChoices: "yes",
    }).forEach(([k, v]) => form.set(k, v));
    parts.forEach((p) => form.append("part", p));
    plan.days.forEach((d) => form.append("days", String(d)));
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
                onChange={(v) => {
                  const next = v as typeof difficulty;
                  setDifficulty(next);
                  if (!paid)
                    setPapers(Math.min(papers, cap, includedPapers(next)));
                }}
              />
              <label>
                Target date
                <input
                  type="date"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                />
              </label>
            </div>
            {!exam.guideOnly ? (
              <div className="studio-pair">
                <StudioSelect
                  label="Papers per day"
                  value={String(papers)}
                  options={Array.from({ length: limit }, (_, i) => ({
                    value: String(i + 1),
                    label: String(i + 1),
                  }))}
                  onChange={(v) => setPapers(Number(v))}
                />
                <label>
                  First paper · IST
                  <input
                    type="time"
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                  />
                </label>
              </div>
            ) : (
              <p>
                This exam has a preparation guide. Daily papers are unavailable.
              </p>
            )}
          </>
        )}
        {current === "Exam papers" && (
          <PaperChoices exam={exam} codes={parts} onChange={setParts} />
        )}
        {current === "Study week" && (
          <>
            <fieldset>
              <legend>Available study days</legend>
              <div className="studio-checks">
                {weekdays.map((day, i) => (
                  <label key={day}>
                    <input
                      type="checkbox"
                      checked={plan.days.includes(i)}
                      onChange={(e) =>
                        setPlan({
                          ...plan,
                          days: e.target.checked
                            ? [...plan.days, i]
                            : plan.days.filter((d) => d !== i),
                        })
                      }
                    />
                    {day}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="studio-pair">
              <label>
                Minutes per study day
                <input
                  type="number"
                  min={15}
                  max={720}
                  value={plan.minutes}
                  onChange={(e) =>
                    setPlan({ ...plan, minutes: Number(e.target.value) })
                  }
                />
              </label>
              <StudioSelect
                label="Practice days per week"
                value={String(plan.frequency)}
                options={weekdays.map((_, i) => ({
                  value: String(i + 1),
                  label: String(i + 1),
                }))}
                onChange={(v) => setPlan({ ...plan, frequency: Number(v) })}
              />
            </div>
            <StudioSelect
              label="Practice intensity"
              value={plan.intensity}
              options={["Light", "Balanced", "Focused"].map((v) => ({
                value: v,
                label: v,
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
