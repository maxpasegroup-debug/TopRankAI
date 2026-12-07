export type NavigationViewer = { role: string; requiresLegalConsent?: boolean } | null;

type SessionEnvironment = {
  window: EventTarget;
  document: EventTarget & { readonly visibilityState: string };
  fetch: typeof fetch;
};

/** Keep public navigation current after history restoration or another tab's logout. */
export function observeViewerSession(onViewer: (viewer: NavigationViewer) => void, environment: SessionEnvironment) {
  let request: AbortController | undefined;
  async function refreshSession() {
    if (environment.document.visibilityState === "hidden") return;
    request?.abort();
    const current = new AbortController();
    request = current;
    try {
      const response = await environment.fetch("/api/auth/viewer", {
        credentials: "same-origin",
        cache: "no-store",
        signal: current.signal,
      });
      if (!response.ok) return;
      const result = await response.json();
      const viewer = result?.data?.viewer;
      if (!current.signal.aborted && (viewer === null || typeof viewer?.role === "string")) onViewer(viewer);
    } catch {
      // A temporary connection failure must not sign out a valid session.
    }
  }
  void refreshSession();
  environment.window.addEventListener("focus", refreshSession);
  environment.window.addEventListener("pageshow", refreshSession);
  environment.document.addEventListener("visibilitychange", refreshSession);
  return () => {
    request?.abort();
    environment.window.removeEventListener("focus", refreshSession);
    environment.window.removeEventListener("pageshow", refreshSession);
    environment.document.removeEventListener("visibilitychange", refreshSession);
  };
}
