import type { IconName } from "@/components/platform/Icon";

type Destination = { href: string; label: string; icon: IconName; tourTip: string };
export const studentPages: Destination[] = [
  { href: "/app", label: "My World", icon: "compass", tourTip: "Start with your general assessment here. You can also see your dreams, next mission and recent progress." },
  { href: "/app/dream-book", label: "Dream Book", icon: "book", tourTip: "Pick your exams here. You can set your target date, difficulty and daily paper time for each one." },
  { href: "/app/training", label: "Training Arena", icon: "target", tourTip: "When it’s time to practise, come here to prepare your paper, start it or retry a recent one." },
  { href: "/app/brain", label: "Brain Studio", icon: "pulse", tourTip: "Take a break between papers with a short focus or memory exercise." },
  { href: "/app/rank", label: "My Rank", icon: "trophy", tourTip: "Join the weekly ranking test and see where you stand on the leaderboard." },
  { href: "/app/evolution", label: "My Evolution", icon: "chart", tourTip: "After a paper, look here to compare your scores, accuracy and pace across attempts." },
  { href: "/app/subscriptions", label: "AI Wallet", icon: "wallet", tourTip: "Check your credits, compare study plans or top up before your next paper." },
  { href: "/app/referrals", label: "Refer & Earn", icon: "star", tourTip: "Find your invite link here and track the rewards you earn from referrals." },
];
export const studentTools: Destination[] = [
  { href: "/app/settings", label: "Settings & Help", icon: "settings", tourTip: "Update your details, share a suggestion or send a bug report with a screenshot." },
  { href: "/app/eva", label: "Ask EVA", icon: "spark", tourTip: "Stuck on a question? Talk to me here and we can work through it together." },
];
export function studentDestination(path: string) {
  const segment = path.split("/")[2] || "";
  if (["daily", "intro", "notes", "practice", "planner", "calendar"].includes(segment))
    return studentPages[2];
  if (["reports", "analytics", "achievements"].includes(segment))
    return studentPages.find(p => p.href === "/app/evolution");
  if (segment === "assessment") return studentPages[0];
  if (["exams", "exam-boards"].includes(segment)) return studentPages[1];
  return [...studentPages, ...studentTools].find(
    (page) => page.href === (segment ? "/app/" + segment : "/app"),
  );
}
