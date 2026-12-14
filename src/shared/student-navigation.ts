import type { IconName } from "@/components/platform/Icon";

type Destination = { href: string; label: string; icon: IconName };
export const studentPages: Destination[] = [
  { href: "/app", label: "My World", icon: "compass" },
  { href: "/app/dream-book", label: "Dream Book", icon: "book" },
  { href: "/app/training", label: "Training Arena", icon: "target" },
  { href: "/app/notes", label: "Notes", icon: "layers" },
  { href: "/app/brain", label: "Brain Studio", icon: "pulse" },
  { href: "/app/rank", label: "My Rank", icon: "trophy" },
  { href: "/app/evolution", label: "My Evolution", icon: "chart" },
  { href: "/app/achievements", label: "Achievements", icon: "medal" },
  { href: "/app/subscriptions", label: "AI Wallet", icon: "wallet" },
  { href: "/app/referrals", label: "Refer & Earn", icon: "star" },
];
export const studentTools: Destination[] = [
  { href: "/app/eva", label: "Ask EVA", icon: "spark" },
  { href: "/app/settings", label: "Settings & Help", icon: "settings" },
];
export function studentDestination(path: string) {
  const segment = path.split("/")[2] || "";
  if (["daily", "intro", "practice", "planner", "calendar"].includes(segment))
    return studentPages[2];
  if (["reports", "analytics"].includes(segment))
    return studentPages.find(p => p.href === "/app/evolution");
  if (["exams", "exam-boards"].includes(segment)) return studentPages[1];
  return [...studentPages, ...studentTools].find(
    (page) => page.href === (segment ? "/app/" + segment : "/app"),
  );
}
