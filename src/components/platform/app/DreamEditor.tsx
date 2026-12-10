"use client";
import { useActionState, useState } from "react";
import { saveDream } from "@/server/actions/studio-dreams";
import {
  levels,
  weekdays,
  planWeek,
  sessionMinutes,
  type StudioPlan,
} from "@/shared/studio-plan";
import { PaperChoices } from "../PaperChoices";
import { selectedPapers, type StudyExam } from "@/shared/paper-choices";
export function DreamEditor({
  code,
  name,
  title,
  date,
  level,
  initial,
  planning,
  subjects,
  paperMinutes,
  exam,
  paperCodes,
}: {
  code: string;
  name: string;
  title: string;
  date: string;
  level: string;
  initial: StudioPlan;
  planning: boolean;
  subjects: string[];
  paperMinutes: number;
  exam: StudyExam;
  paperCodes: string[];
}) {
  const [message, action, pending] = useActionState(saveDream, "");
  const [plan, set] = useState(initial);
  const [parts, setParts] = useState(
    selectedPapers(exam.code, exam.parts, {
      partCodes: paperCodes.length ? paperCodes : undefined,
    }).map((p) => p.code),
  );
  const tooMuch =
    plan.frequency > plan.days.length ||
    plan.minutes < sessionMinutes(plan, paperMinutes);
  return (
    <form className="studio-panel studio-form" action={action}>
      <h1>{planning ? "Your Top Rank Plan" : "Your dream"}</h1>
      <p>{name}</p>
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="plan" value={planning ? "yes" : "no"} />
      <label>
        Aspiration
        <input
          name="title"
          defaultValue={title}
          required
          minLength={2}
          maxLength={120}
        />
      </label>
      {planning && exam.parts.length > 0 && (
        <div>
          <PaperChoices exam={exam} codes={parts} onChange={setParts} />
          {parts.map((p) => (
            <input key={p} type="hidden" name="part" value={p} />
          ))}
        </div>
      )}
      <div className="studio-pair">
        <label>
          Preparation level
          <select name="level" defaultValue={level}>
            {levels.map((l) => (
              <option key={l} value={l}>
                {l.charAt(0) + l.slice(1).toLowerCase()}
              </option>
            ))}
          </select>
        </label>
        <label>
          Target date
          <input type="date" name="date" defaultValue={date} />
        </label>
      </div>
      {planning && (
        <>
          <fieldset>
            <legend>Available study days</legend>
            <div className="studio-checks">
              {weekdays.map((day, i) => (
                <label key={day}>
                  <input
                    type="checkbox"
                    name="days"
                    value={i}
                    checked={plan.days.includes(i)}
                    onChange={(e) =>
                      set({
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
                name="minutes"
                type="number"
                min={15}
                max={720}
                required
                value={plan.minutes}
                onChange={(e) =>
                  set({ ...plan, minutes: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Practice days per week
              <input
                name="frequency"
                type="number"
                min={1}
                max={7}
                required
                value={plan.frequency}
                onChange={(e) =>
                  set({ ...plan, frequency: Number(e.target.value) })
                }
              />
            </label>
          </div>
          <label>
            Practice intensity
            <select
              name="intensity"
              value={plan.intensity}
              onChange={(e) =>
                set({
                  ...plan,
                  intensity: e.target.value as StudioPlan["intensity"],
                })
              }
            >
              {["Light", "Balanced", "Focused"].map((i) => (
                <option key={i}>{i}</option>
              ))}
            </select>
          </label>
          {subjects.length > 0 && (
            <fieldset>
              <legend>Priority subjects</legend>
              <div className="studio-checks">
                {subjects.map((s) => (
                  <label key={s}>
                    <input
                      type="checkbox"
                      name="subjects"
                      value={s}
                      checked={plan.subjects.includes(s)}
                      onChange={(e) =>
                        set({
                          ...plan,
                          subjects: e.target.checked
                            ? [...plan.subjects, s]
                            : plan.subjects.filter((t) => t !== s),
                        })
                      }
                    />
                    {s}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <section aria-live="polite">
            <h3>Your first week</h3>
            <div className="studio-week">
              {planWeek(plan).map((row) => (
                <div key={row.day}>
                  <b>{row.day}</b>
                  <span>{row.activity}</span>
                  {row.subject && <small>{row.subject}</small>}
                </div>
              ))}
            </div>
            <p>
              {tooMuch
                ? "Adjust your study days or daily time to fit this week."
                : plan.days.length * plan.minutes +
                  " minutes available each week."}{" "}
              Allow {sessionMinutes(plan, paperMinutes)} minutes for a short
              practice session with review. Full mocks use their official
              duration.
            </p>
          </section>
        </>
      )}
      {message && <p role="alert">{message}</p>}
      <button className="tp-btn" disabled={pending || (planning && tooMuch)}>
        {pending
          ? "Saving…"
          : planning
            ? "Save plan and start training"
            : "Save dream"}
      </button>
    </form>
  );
}
