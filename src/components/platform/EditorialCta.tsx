import Link from "next/link";
import { Icon } from "./Icon";

export function EditorialCta({ title = "Your next chapter starts today.", body = "Choose your exam. Find your rhythm. Take your next step." }: { title?: string; body?: string }) {
  return <section className="tp-editorial-cta flex flex-wrap items-center justify-between gap-8 px-[var(--page-gutter)] py-12 lg:py-16"><div><span className="tp-kicker">A LITTLE CLOSER, EVERY DAY</span><h2 className="mt-4 max-w-[700px] text-[clamp(28px,3.5vw,48px)] font-semibold leading-tight tracking-[-0.035em]">{title}</h2><p className="mt-4 text-sm leading-relaxed">{body}</p></div><Link href="/register" className="tp-btn tp-btn-lg tp-btn-paper">Start preparing <Icon name="arrow-right" size={18} /></Link></section>;
}
