import { Logo } from "@/components/platform/Logo";

export function Brand() {
  return <a draggable={false} className="brand-lockup" href="/" aria-label="TopRank home"><Logo /></a>;
}
