"use client";
import type { ButtonHTMLAttributes } from "react";

export function HintButton({
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className="arcade-hint" {...props}>
      <svg
        aria-hidden="true"
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      >
        <path
          className="hint-rays"
          d="M12 1v2M3.5 4.5l1.6 1.6M1 12h2m18 0h2m-4-6 1.5-1.5"
        />
        <path
          className="hint-glass"
          d="M8.5 16c0-2-2.5-3-2.5-6a6 6 0 0 1 12 0c0 3-2.5 4-2.5 6z"
        />
        <path d="M9 19h6m-5 3h4" />
      </svg>
      {children}
    </button>
  );
}
