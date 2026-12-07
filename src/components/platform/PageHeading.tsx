import type { ReactNode } from "react";

export function PageHeading({ eyebrow, title, accent, description, children }: { eyebrow: string; title: string; accent: string; description: string; children?: ReactNode }) {
  return (
    <header className="tp-page-intro grid gap-8 px-[var(--page-gutter)] py-12 md:grid-cols-[1.25fr_1fr] md:items-end md:gap-16 lg:py-20">
      <div><span className="tp-kicker text-brand">{eyebrow}</span><h1 className="tp-editorial-title mt-5">{title}<br /><em>{accent}</em></h1></div>
      <div className="max-w-[470px] md:justify-self-end"><p className="text-[15px] leading-[1.85] text-muted">{description}</p>{children}</div>
    </header>
  );
}
