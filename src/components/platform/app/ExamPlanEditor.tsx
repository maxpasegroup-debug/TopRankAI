"use client";
import { earliestExamDate, targetDateHint } from "@/shared/exam-target-date";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { requiredPapers, selectedPapers, type StudyExam as CatalogueExam, type StudyGroup as Group } from "@/shared/paper-choices";
import { PaperChoices } from "../PaperChoices";
import { Icon } from "../Icon";
import { confirmAction, toast } from "../AppToaster";
import { updateExamPlan } from "@/server/actions/platform";

type Level = "BEGINNER" | "INTERMEDIATE" | "ADVANCED" | "EXTREME";

type Target = {
  examId: string;
  examName: string;
  partCodes: string[];
  level: Level;
  targetDate: string;
  dailyMinutes: number;
};

const levels: { value: Level; label: string; minutes: number }[] = [
  { value: "BEGINNER", label: "Beginner", minutes: 30 },
  { value: "INTERMEDIATE", label: "Intermediate", minutes: 45 },
  { value: "ADVANCED", label: "Advanced", minutes: 90 },
  { value: "EXTREME", label: "Extreme", minutes: 120 },
];

export function ExamPlanEditor({ groups, initial, currentYear, initialSearch }: { initialSearch?: string; groups: Group[]; initial: Target[]; currentYear: number }) {
  const router = useRouter();
  const [search, setSearch] = useState(initialSearch ?? "");
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Target[]>(initial);
  const [openGroup, setOpenGroup] = useState<string | null>(null);

  const examById = useMemo(() => {
    const map = new Map<string, CatalogueExam>();
    for (const group of groups) for (const exam of group.exams) map.set(exam.id, exam);
    return map;
  }, [groups]);

  async function toggle(exam: CatalogueExam) {
    const exists = selected.some((item) => item.examId === exam.id);
    if (exists) {
      if (selected.length === 1) {
        toast.error("Keep at least one exam in your plan.");
        return;
      }
      const confirmed = await confirmAction({
        title: `Remove ${exam.shortName ?? exam.name}?`,
        description:
          "New papers stop and the exam leaves the switcher. Your attempts, targets, syllabus progress and notes are kept, and adding the same exam and target year again resumes them.",
        confirmLabel: "Remove exam",
        cancelLabel: "Keep it",
        tone: "danger",
      });
      if (!confirmed) return;
      setSelected((current) => current.filter((item) => item.examId !== exam.id));
      return;
    }
    setSelected((current) => [...current, {
      examId: exam.id,
      examName: exam.name,
      partCodes: requiredPapers(exam.code, exam.parts),
      level: "INTERMEDIATE",
      targetDate: "",
      dailyMinutes: 45,
    }]);
  }

  function setLevel(examId: string, level: Level) {
    const minutes = levels.find((item) => item.value === level)?.minutes ?? 45;
    setSelected((current) => current.map((item) => item.examId === examId ? { ...item, level, dailyMinutes: minutes } : item));
  }

  function setField(examId: string, key: "dailyMinutes", value: number) {
    setSelected((current) => current.map((item) => item.examId === examId ? { ...item, [key]: value } : item));
  }

  async function save() {
    if (!selected.length) {
      toast.error("Keep at least one exam in your plan.");
      return;
    }
    if (selected.some(item=>!item.targetDate || item.targetDate < earliestExamDate())) { toast.error(targetDateHint); return; }
    const goals: string[] = [];
    const practice = selected.filter(item => {
      const exam = examById.get(item.examId);
      if (exam?.guideOnly) goals.push(exam.code);
      return exam && !exam.guideOnly;
    });
    for (const item of practice) {
      const exam = examById.get(item.examId)!;
      if (exam.parts.length && !selectedPapers(exam.code, exam.parts, item).length) {
        toast.error(`Choose at least one paper for ${exam.shortName ?? exam.name}.`);
        return;
      }
    }
    const toastId = toast.loading("Saving your exam plan…");
    startTransition(async () => {
      const result = await updateExamPlan(practice.map((item) => ({
        examId: item.examId,
        partCodes: item.partCodes,
        level: item.level,
        targetYear: Number(item.targetDate.slice(0,4)), targetDate:item.targetDate,
        dailyMinutes: item.dailyMinutes,
      })), goals, selected.flatMap(item=>{const exam=examById.get(item.examId);return exam?.guideOnly ? [{code:exam.code,date:item.targetDate,level:item.level}] : []}));
      if (!result.ok) {
        toast.error(result.message, { id: toastId });
        return;
      }
      toast.success("Exam plan saved.", { id: toastId });
      router.refresh();
    });
  }

  return (
    <div className="tp-dash">
      <div className="tp-stack tp-gap-20">
        <section className="tp-card tp-card-pad">
          <div className="tp-row-between" style={{ marginBottom: 14 }}>
            <div>
              <h2 style={{ fontSize: 18 }}>Your exams</h2>
              <p className="tp-xs tp-faint" style={{ marginTop: 3 }}>{selected.length} selected · each with its own level</p>
            </div>
            <span className="tp-pill tp-pill-brand">{selected.length}</span>
          </div>

          {selected.length ? (
            <div className="tp-stack tp-gap-16">
              {selected.map((item) => {
                const exam = examById.get(item.examId);
                if (exam?.guideOnly) return <div key={item.examId} className="tp-card p-4">
                  <div className="tp-row-between"><h3>{exam.name}</h3>
                  <button type="button" className="tp-btn tp-btn-ghost tp-btn-sm" onClick={() => toggle(exam)}>Remove</button></div>
                  <p className="text-sm text-muted">Saved goal</p>
                </div>;
                return (
                  <div key={item.examId} className="tp-card" style={{ padding: 16, background: "var(--tp-surface-2)" }}>
                    <div className="tp-row-between" style={{ alignItems: "flex-start" }}>
                      <div>
                        <h3 style={{ fontSize: 16 }}>{exam?.shortName ?? item.examName}</h3>
                        <p className="tp-xs tp-faint" style={{ marginTop: 2 }}>
                          {exam?.subjectNames.slice(0, 4).join(" · ")}
                        </p>
                      </div>
                      <button type="button" className="tp-btn tp-btn-danger tp-btn-sm" onClick={() => exam && toggle(exam)}>
                        Remove
                      </button>
                    </div>

                    <div className="tp-level-select">
                      {levels.map((level) => (
                        <button
                          key={level.value}
                          type="button"
                          className="tp-level-btn"
                          data-active={item.level === level.value}
                          onClick={() => setLevel(item.examId, level.value)}
                        >
                          {level.label}
                        </button>
                      ))}
                    </div>

                    {exam && <PaperChoices exam={exam} codes={item.partCodes} onChange={partCodes =>
                      setSelected(current => current.map(entry => entry.examId === exam.id ? { ...entry, partCodes } : entry))}/>}
                    <div className="tp-row tp-gap-12 tp-wrap tp-mt-8">
                      <label className="exam-target-year">Target date<input type="date" required min={earliestExamDate()} max={currentYear+8+"-12-31"} value={item.targetDate} onChange={e=>setSelected(selected.map(entry=>entry.examId===item.examId ? {...entry,targetDate:e.target.value} : entry))}/></label>
                      <label className="tp-xs tp-muted tp-row tp-gap-4">
                        Daily minutes
                        <input
                          type="number"
                          min={15}
                          max={1440}
                          className="tp-input"
                          style={{ width: 84, minHeight: 32, padding: "2px 8px", fontSize: 12 }}
                          value={item.dailyMinutes}
                          onChange={(event) => setField(item.examId, "dailyMinutes", Number(event.target.value))}
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="tp-small tp-muted">No exam selected. Choose at least one from the catalogue.</p>
          )}

          <div className="tp-row tp-gap-8 tp-mt-16 tp-wrap">
            <button type="button" className="tp-btn" onClick={save} disabled={pending}>
              {pending ? "Saving…" : "Save exam plan"} {pending ? null : <Icon name="check" size={15} />}
            </button>
            <Link className="tp-btn tp-btn-ghost" href="/app">Back to dashboard</Link>
          </div>
        </section>

        <section className="tp-card tp-card-pad">
          <h2 style={{ fontSize: 18, marginBottom: 4 }}>Add another exam</h2>
          <p className="tp-xs tp-faint" style={{ marginBottom: 14 }}>Choose any listed exam as a goal. Exams with daily practice also have a preparation level.</p>

          <div className="tp-stack tp-gap-10">
            <label className="tp-field"><span className="tp-label">Find an exam or goal</span>
              <input className="tp-input" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Exam name or category"/>
            </label>
            {groups.map((group) => {
              const query = search.trim().toLowerCase();
              const matches = group.exams.filter(exam => [group.name, exam.name, exam.shortName, exam.code.replace(/_/g, " ")].join(" ").toLowerCase().includes(query));
              if (!matches.length) return null;
              const open = query ? true : openGroup === group.slug;
              const count = group.exams.filter((exam) => selected.some((item) => item.examId === exam.id)).length;
              return (
                <div className="tp-card" key={group.slug} style={{ overflow: "hidden" }}>
                  <button
                    type="button"
                    className="tp-row-between"
                    onClick={() => { if (query) setSearch(""); setOpenGroup(open ? null : group.slug); }}
                    style={{ width: "100%", padding: "14px 16px", border: 0, background: "transparent", cursor: "pointer", textAlign: "left" }}
                  >
                    <span>
                      <span style={{ fontWeight: 650, fontSize: 14, display: "block" }}>{group.name}</span>
                      <span className="tp-xs tp-faint">{group.exams.length} {group.exams.length === 1 ? "exam" : "exams"}</span>
                    </span>
                    <span className="tp-row tp-gap-8">
                      {count ? <span className="tp-pill tp-pill-brand">{count} added</span> : null}
                      <Icon name="chevron-down" size={18} style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 180ms ease", color: "var(--tp-faint)" }} />
                    </span>
                  </button>
                  {open ? (
                    <div className="tp-stack tp-gap-8" style={{ padding: "0 16px 16px" }}>
                      {matches.map((exam) => {
                        const isSelected = selected.some((item) => item.examId === exam.id);
                        return (
                          <label className="tp-exam-option" data-selected={isSelected} key={exam.id}>
                            <input type="checkbox" checked={isSelected} onChange={() => toggle(exam)} />
                            <span className="tp-grow">
                              <h4>{exam.shortName ?? exam.name}</h4>
                              <p>{exam.subjectNames.slice(0, 4).join(" · ")}</p>
                            </span>
                            <span className="tp-xs tp-faint tp-nowrap">
                              {exam.guideOnly ? "Guide" : "Daily practice"}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <aside className="tp-stack tp-gap-20">
        <section className="tp-card tp-card-pad">
          <h3 style={{ fontSize: 16, marginBottom: 10 }}>Preparation levels</h3>
          <div className="tp-stack tp-gap-12">
            {[
              ["Beginner", "Practise core concepts and direct questions."],
              ["Intermediate", "Apply familiar concepts to different exam questions."],
              ["Advanced", "Connect concepts to solve multi-step questions."],
              ["Extreme", "Tackle the most demanding questions in your exam pattern."],
            ].map(([label, body]) => (
              <div key={label}>
                <div className="tp-row-between tp-small">
                  <span style={{ fontWeight: 600 }}>{label}</span>
                </div>
                <div className="tp-xs tp-muted" style={{ marginTop: 2 }}>{body}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="tp-card tp-card-pad">
          <h3 style={{ fontSize: 16, marginBottom: 10 }}>How this affects today</h3>
          <p className="tp-small tp-muted">
            Your active exam sets the paper pattern. Your level sets the question difficulty. Choose your daily paper count in Dream Book.
            Budget these minutes for reviewing mistakes after your papers. Each paper keeps its own timer and question count.
            Paper size and marking always follow the official exam configuration.
          </p>
          <div className="tp-note tp-mt-16">
            <strong>Removing an exam</strong> stops new papers for it and hides it from the exam switcher, but keeps
            your attempts, targets, syllabus progress and notes. Add the same exam and target year again to resume
            exactly where you stopped.
          </div>
        </section>
      </aside>
    </div>
  );
}
