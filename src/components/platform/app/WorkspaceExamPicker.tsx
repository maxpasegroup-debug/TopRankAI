"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { setActiveExam } from "@/server/actions/platform";
import { Icon } from "../Icon";
import type { ShellExam } from "./AppShell";

export function WorkspaceExamPicker({
  exams,
  activeCode,
}: {
  exams: ShellExam[];
  activeCode: string | null;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const active = exams.find((exam) => exam.code === activeCode) ?? exams[0];
  if (!active) return null;

  function closeMenu() {
    if (menu.current) {
      menu.current.open = false;
      menu.current.querySelector("summary")?.focus({ preventScroll: true });
    }
  }
  function switchExam(exam: ShellExam) {
    closeMenu();
    if (exam.code === active.code || pending) return;
    setMessage("Switching to " + exam.label + "…");
    startTransition(async () => {
      try {
        const result = await setActiveExam(exam.code);
        if (result.ok) router.refresh();
        setMessage(
          result.ok
            ? "Study focus changed to " + exam.label + "."
            : result.message,
        );
      } catch {
        setMessage("Exam switch failed. Open the list to try again.");
      }
    });
  }
  return (
    <section className="study-context" aria-label="Current study focus">
      <div className="study-context-name">
        <span className="study-context-icon">
          <Icon name="target" size={23} />
        </span>
        <div>
          <small>Study focus</small>
          <strong>{active.label}</strong>
        </div>
      </div>
      <details
        ref={menu}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            closeMenu();
          }
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget))
            e.currentTarget.open = false;
        }}
      >
        <summary aria-busy={pending}>
          Switch exam
          <Icon name="chevron-down" size={16} />
        </summary>
        <div
          className="study-context-menu"
          role="group"
          aria-label="Exams in your plan"
        >
          {exams.map((exam) => (
            <button
              type="button"
              key={exam.code}
              aria-pressed={exam.code === active.code}
              disabled={pending}
              onClick={() => switchExam(exam)}
            >
              {exam.label}
              {exam.code === active.code && <Icon name="check" size={16} />}
            </button>
          ))}
          <Link href="/app/dream-book">
            Manage exams
            <Icon name="arrow-right" size={15} />
          </Link>
        </div>
      </details>
      <p role="status">{message}</p>
    </section>
  );
}
