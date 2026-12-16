"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import {
  dreamEditorData,
  removeDream,
  setCurrentDream,
} from "@/server/actions/studio-dreams";
import { canonicalExamCode } from "@/shared/exam-directory";
import { defaultPlan, goalTitle } from "@/shared/studio-plan";
import { toast } from "../AppToaster";
import { EvaPortrait } from "@/components/eva/eva-companion";
import { Icon } from "../Icon";
import dynamic from "next/dynamic";
const DreamEditor = dynamic(
  () => import("./DreamEditor").then((m) => m.DreamEditor),
  { loading: () => <p role="status">Opening dream details…</p> },
);
import { StudioSelect } from "./StudioSelect";

export type DreamData = Awaited<ReturnType<typeof dreamEditorData>>;
export type DreamAction = {
  mode: "add" | "edit" | "plan" | "manage" | "remove";
  code?: string;
  focusOnSave?: boolean;
};

export function DreamDialog({
  data,
  initial,
  close,
}: {
  data: DreamData;
  initial: DreamAction;
  close: () => void;
}) {
  const { book } = data,
    ref = useRef<HTMLDialogElement>(null),
    heading = useId();
  const [mode, setMode] = useState(initial.mode),
    [code, setCode] = useState(initial.code || "");
  const [error, setError] = useState(""),
    [pending, start] = useTransition();
  const dream = book.dreams.find((d) => d.code === code);
  const exam = book.options.find((e) => canonicalExamCode(e.code) === code);
  const available = book.options.filter(
    (e) => !book.dreams.some((d) => d.code === canonicalExamCode(e.code)),
  );
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      el?.close();
      document.documentElement.style.overflow = previous;
    };
  }, []);
  function done() {
    close();
  }
  function change(action: "remove" | "select") {
    if (!code) return;
    start(async () => {
      try {
        const r =
          action === "remove"
            ? await removeDream(code)
            : await setCurrentDream(code);
        if (!r.ok) {
          setError(r.message);
          return;
        }
        done();
        toast.success(r.message);
      } catch {
        setError("This change could not be saved. Please try again.");
      }
    });
  }
  const title =
    mode === "manage"
      ? exam?.shortName || exam?.name || "Manage dream"
      : mode === "remove"
        ? "Remove this dream?"
        : mode === "plan" && !exam?.guideOnly
          ? "Your Top Rank Plan"
          : mode === "add"
            ? "Add a dream"
            : "Edit dream";
  return (
    <dialog
      ref={ref}
      className="dream-dialog"
      aria-labelledby={heading}
      onCancel={(e) => {
        e.preventDefault();
        if (!pending) close();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !pending) {
          const b = ref.current.getBoundingClientRect();
          if (
            e.clientX < b.left ||
            e.clientX > b.right ||
            e.clientY < b.top ||
            e.clientY > b.bottom
          )
            close();
        }
      }}
    >
      <header>
        <h2 id={heading}>{title}</h2>
        <button
          type="button"
          className="dream-dismiss"
          onClick={close}
          disabled={pending}
          aria-label="Close dialog"
        >
          <Icon name="x" size={18} />
        </button>
      </header>
      {mode === "manage" && dream && (
        <div className="dream-menu">
          <button onClick={() => setMode(dream.exam.guideOnly ? "edit" : "plan")}>
            <Icon name="edit" />
            {dream.exam.guideOnly ? "Edit dream" : "Edit dream and study plan"}
          </button>
          {book.active?.code !== code && (
            <button onClick={() => change("select")} disabled={pending}>
              <Icon name="target" />
              Make current dream
            </button>
          )}
          <button className="dream-danger" onClick={() => setMode("remove")}>
            <Icon name="trash" />
            Remove dream
          </button>
        </div>
      )}
      {mode === "remove" && (
        <>
          <EvaPortrait decorative mood="concerned" />
          <p>
            Remove <strong>{dream?.title}</strong> and its schedule from Dream
            Book? Your completed papers and results stay in your history.
          </p>
          <footer>
            <button
              className="tp-btn tp-btn-ghost"
              onClick={close}
              disabled={pending}
            >
              Keep dream
            </button>
            <button
              className="tp-btn tp-btn-danger"
              disabled={pending}
              onClick={() => change("remove")}
            >
              {pending ? "Removing…" : "Remove dream"}
            </button>
          </footer>
        </>
      )}
      {mode === "add" && !exam && (
        <StudioSelect
          label="Exam"
          searchable
          value=""
          options={available.map((e) => ({
            value: canonicalExamCode(e.code),
            label: (e.shortName || e.name) + " · " + e.categoryName,
          }))}
          onChange={setCode}
        />
      )}
      {exam && (mode === "edit" || mode === "plan" || mode === "add") && (
        <DreamEditor
          key={code + mode}
          focusOnSave={mode==="add" && initial.focusOnSave}
          code={code}
          exam={exam}
          title={
            dream?.title ||
            goalTitle(exam.category, exam.shortName || exam.name)
          }
          level={dream?.level || "INTERMEDIATE"}
          date={dream?.date || ""}
          initial={dream?.plan || defaultPlan()}
          paperCodes={dream?.target?.parts.map((p) => p.code) || []}
          count={dream?.target?.papersPerDay ?? dream?.plan?.preferredPapers ?? 1}
          gapMinutes={dream?.target?.paperGapMinutes ?? dream?.plan?.paperGapMinutes ?? 45}
          startMinutes={dream?.target?.dailyStartMinutes ?? dream?.plan?.preferredStartMinutes ?? 480}
          planning={mode === "plan" && !exam.guideOnly}
          onDone={done}
        />
      )}
      {error && (
        <p role="alert" className="dream-error">
          {error}
        </p>
      )}
    </dialog>
  );
}

export function DreamActionLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  const [data, setData] = useState<DreamData | null>(null);
  const [pending, start] = useTransition();
  const query = new URL(href, "https://local.invalid").searchParams;
  const initial: DreamAction = query.has("plan")
    ? { mode: "plan", code: query.get("plan") || "" }
    : query.has("edit") ? {mode:"edit",code:query.get("edit") || ""} : { mode: "add" };
  return (
    <>
      <Link
        href={href}
        prefetch={false}
        className={className}
        aria-busy={pending}
        onClick={(e) => {
          if (
            e.metaKey ||
            e.ctrlKey ||
            e.shiftKey ||
            e.altKey ||
            e.button !== 0
          )
            return;
          e.preventDefault();
          if (!pending)
            start(async () => {
              try {
                setData(await dreamEditorData());
              } catch {
                toast.error("Could not open your dream. Please try again.");
              }
            });
        }}
      >
        {children}
      </Link>
      {data && (
        <DreamDialog
          initial={initial}
          data={data}
          close={() => setData(null)}
        />
      )}
    </>
  );
}
