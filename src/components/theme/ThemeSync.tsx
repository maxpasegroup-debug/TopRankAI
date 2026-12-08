"use client";

import { useEffect, useSyncExternalStore } from "react";

export type ThemeMode = "light" | "dark";
const key = "toprank_theme";
const changed = "toprank-theme-changed";

function currentTheme(): ThemeMode {
  const current = document.documentElement.dataset.theme;
  if (current === "light" || current === "dark") return current;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function applyTheme(mode: ThemeMode) {
  document.documentElement.dataset.theme = mode;
  try {
    localStorage.setItem(key, mode);
  } catch {
    /* Cookies still persist the choice. */
  }
  document.cookie =
    key + "=" + mode + "; path=/; max-age=31536000; samesite=lax";
  window.dispatchEvent(new Event(changed));
}

function subscribe(listener: () => void) {
  window.addEventListener(changed, listener);
  return () => window.removeEventListener(changed, listener);
}

export function useTheme(): ThemeMode {
  return useSyncExternalStore(subscribe, currentTheme, () => "light");
}

export function ThemeSync() {
  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(key);
    } catch {
      /* Use the server preference. */
    }
    applyTheme(
      stored === "light" || stored === "dark" ? stored : currentTheme(),
    );
    const followTab = (event: StorageEvent) => {
      if (
        event.key === key &&
        (event.newValue === "light" || event.newValue === "dark")
      )
        applyTheme(event.newValue);
    };
    window.addEventListener("storage", followTab);
    return () => window.removeEventListener("storage", followTab);
  }, []);
  return null;
}
