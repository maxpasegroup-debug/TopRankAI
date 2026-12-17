"use client";

import { timingLabel } from "@/server/platform/paper-clock";
import { useState } from "react";
import type { PatternPart } from "@/server/platform/patterns";

export function ExamPaperFormats({ parts, note }: { parts: PatternPart[]; note?: string | null }) {
  const [code, setCode] = useState("");
  const part = parts.find(p => p.code === code) ?? parts[0];
  if (!part) return null;
  return (
    <section className="tp-exam-section tp-exam-detail-page" aria-labelledby="paper-format">
      <div className="tp-shell">
        <h2 id="paper-format" className="text-2xl font-bold">Practice paper format</h2>
        {parts.length > 1 && <label className="my-4 grid max-w-xl gap-2 text-sm font-semibold">
          Choose a paper
          <select className="tp-input" onChange={event => setCode(event.target.value)} value={part.code}>
            {parts.map(p => <option key={p.code} value={p.code}>{p.name}</option>)}
          </select>
        </label>}
        <article className="tp-pattern-row mt-4 grid gap-6 md:grid-cols-2" aria-live="polite">
          <div className="min-w-0">
            <h3 className="text-lg font-bold">{part.name}</h3>
            <p className="mt-2">{part.totalQuestions} questions · {part.totalMarks} marks · {part.durationMinutes} minutes</p>
            {part.description && <p className="tp-small tp-muted mt-2">{part.description}</p>}
            {part.blocks && <p className="tp-small mt-3">Timed sections · {timingLabel(part.blocks)}</p>}
            {note && <p className="tp-small tp-muted mt-3">{note}</p>}
            {part.sourceUrl && <a className="tp-link tp-small mt-4 inline-block" href={part.sourceUrl}
              target="_blank" rel="noopener noreferrer">View exam source ↗</a>}
          </div>
          <div className="tp-stack tp-gap-12">
            {part.sections.map(s => <div className="tp-snapshot-row tp-small" key={s.name}>
              <span>{s.name}{s.partialCredit && <small className="block">Partial credit available</small>}</span>
              {s.response ? <span>{s.response==="DRAWING" ? "Photo" : "Written"} · {s.totalMarks} marks</span> :
              <span>{s.questionCount} Q · +{Number(s.marksPerQuestion.toFixed(3))} / {s.negativeMarks
                ? "−" + (s.negativeMarks === s.marksPerQuestion/3 ? "⅓ of marks" : s.negativeMarks===s.marksPerQuestion/4 ? "¼ of marks" : s.negativeMarks) : "0"}</span>}
            </div>)}
            <p className="tp-xs tp-muted">Marks shown for correct and wrong answers. Unanswered questions score zero.</p>
          </div>
        </article>
      </div>
    </section>
  );
}
