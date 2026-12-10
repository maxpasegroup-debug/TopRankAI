"use client";
import { useRef } from "react";
export function MemberDialog({
  label,
  title,
  children,
}: {
  label: string;
  title?: string;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        className="tp-btn tp-btn-soft tp-btn-sm"
        onClick={() => dialog.current?.showModal()}
      >
        {label}
      </button>
      <dialog ref={dialog} className="ops-dialog" aria-label={title ?? label}>
        <header>
          <h2>{title ?? label}</h2>
          <button
            aria-label="Close"
            className="tp-btn tp-btn-ghost tp-btn-sm"
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
        </header>
        {children}
      </dialog>
    </>
  );
}
