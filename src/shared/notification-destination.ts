export function notificationDestination(href: string | null) {
  const fallback = "/app/notifications";
  if (href === "/account/contact" || href === "/app/settings#feedback") return "/app/settings/feedback";
  if (!href || !/^\/app(?:\/|\?|#|$)/.test(href) || /[\\\u0000-\u001f]/.test(href)) return fallback;
  const url = new URL(href, "https://toprank.invalid");
  const path = url.pathname;
  if (!/^\/app(?:\/|$)/.test(path)) return fallback;
  if (path === "/app/exams" || path === "/app/exam-boards" || path.startsWith("/app/exam-boards/")) {
    const goal = url.searchParams.get("exam") ?? path.split("/")[3];
    return "/app/dream-book" + (goal ? "?goal=" + encodeURIComponent(goal) : "");
  }
  if (path === "/app/daily") return "/app/training";
  if (path === "/app/analytics") return "/app/evolution";
  if (/^\/app\/(?:learn|syllabus)(?:\/|$)/.test(path)) return "/app/notes";
  return path + url.search + url.hash;
}
