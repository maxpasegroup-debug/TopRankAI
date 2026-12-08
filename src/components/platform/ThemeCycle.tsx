"use client";

import { applyTheme, useTheme } from "../theme/ThemeSync";
import { Icon } from "./Icon";

export function ThemeCycle({ className = "tp-theme" }: { className?: string }) {
  const mode = useTheme();
  const next = mode === "light" ? "dark" : "light";
  const label = "Switch to " + next + " theme";
  return (
    <button
      type="button"
      className={className}
      onClick={() => applyTheme(next)}
      aria-label={label}
      title={label}
    >
      <Icon name={mode === "light" ? "sun" : "moon"} />
    </button>
  );
}
