"use client";

import { applyTheme, useTheme } from "./ThemeSync";

export function ThemeToggle() {
  const mode = useTheme();
  return (
    <label className="theme-control">
      <span className="sr-only">Color theme</span>
      <select
        aria-label="Color theme"
        value={mode}
        onChange={(event) =>
          applyTheme(event.target.value === "dark" ? "dark" : "light")
        }
      >
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
