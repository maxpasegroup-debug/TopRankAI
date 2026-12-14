"use client";

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Toaster as HotToaster, toast } from "react-hot-toast";

import { EvaPortrait } from "@/components/eva/eva-companion";
import "@/styles/eva-feedback.css";

export { toast };

export type ConfirmOptions = {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
};

type Prompt = ConfirmOptions & { finish: (answer: boolean) => void };
let pending: Prompt | null = null;
const listeners = new Set<() => void>();
const snapshot = () => pending;
const empty = () => null;
function subscribe(update: () => void) {
  listeners.add(update);
  return () => { listeners.delete(update); };
}
function notify() { listeners.forEach(update => update()); }

export function dismissConfirm() { pending?.finish(false); }

export function confirmAction(options: ConfirmOptions): Promise<boolean> {
  dismissConfirm();
  return new Promise(resolve => {
    const prompt = { ...options, finish(answer: boolean) {
      if (pending !== prompt) return;
      pending = null;
      notify();
      resolve(answer);
    } };
    pending = prompt;
    notify();
  });
}

function ConfirmPrompt({ prompt }: { prompt: Prompt }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, [prompt]);
  return <dialog ref={ref} className="tp-toast-card eva-confirm" data-visible="true" role="alertdialog"
    aria-labelledby="eva-confirm-title" aria-describedby={prompt.description ? "eva-confirm-message" : undefined}
    onCancel={event => { event.preventDefault(); prompt.finish(false); }}>
    <div className="eva-alert-heading"><EvaPortrait decorative mood={prompt.tone === "danger" ? "concerned" : "curious"} />
      <h2 id="eva-confirm-title">{prompt.title}</h2></div>
    {prompt.description && <p id="eva-confirm-message">{prompt.description}</p>}
    <div className="tp-toast-actions">
      <button type="button" autoFocus className="tp-btn tp-btn-ghost tp-btn-sm" onClick={() => prompt.finish(false)}>{prompt.cancelLabel ?? "Cancel"}</button>
      <button type="button" className={"tp-btn tp-btn-sm" + (prompt.tone === "danger" ? " tp-btn-danger" : "")}
        onClick={() => prompt.finish(true)}>{prompt.confirmLabel ?? "Confirm"}</button>
    </div>
  </dialog>;
}

export function AppToaster() {
  const prompt = useSyncExternalStore(subscribe, snapshot, empty);
  const pathname = usePathname();
  useEffect(() => {
    dismissConfirm();
  }, [pathname]);

  return (
    <>{prompt && <ConfirmPrompt prompt={prompt} />}
    <HotToaster
      position="top-center"
      gutter={10}
      containerStyle={{ top: 74 }}
      toastOptions={{
        duration: 4200,
        icon: <EvaPortrait decorative mood="listening" />,
        style: {
          background: "var(--tp-surface)",
          color: "var(--tp-ink)",
          border: "1px solid var(--tp-line-strong)",
          borderRadius: 12,
          boxShadow: "0 18px 50px rgba(8, 6, 18, 0.22)",
          fontSize: 13,
          fontWeight: 550,
          maxWidth: "min(440px, calc(100vw - 28px))",
          padding: "10px 14px",
        },
        success: { icon: <EvaPortrait decorative mood="success" /> },
        error: {
          duration: 6000,
          icon: <EvaPortrait decorative mood="concerned" />,
          style: { borderColor: "color-mix(in srgb, var(--tp-danger) 35%, var(--tp-line-strong))" },
        },
        loading: { icon: <EvaPortrait decorative mood="thinking" /> },
      }}
    /></>
  );
}
