import { EvaMark } from "@/components/eva/EvaMark";
import Link from "next/link";
import type { ReactNode } from "react";
import { company, contactEmail, policyUpdated } from "@/shared/company";
import { CompanyDetails } from "./CompanyDetails";
import { PublicShell } from "./PublicShell";

export type PolicySection = { id: string; title: string; content: ReactNode };

export function LegalDocument({
  title,
  introduction,
  sections,
  related,
}: {
  title: string;
  introduction: string;
  sections: PolicySection[];
  related: { href: string; label: string };
}) {
  return (
    <PublicShell className="legal-reader">
      <header className="tp-page-intro px-[var(--page-gutter)] py-10 md:py-16">
        <p className="tp-kicker mb-4 text-brand">
          Last updated{" "}
          <time dateTime={policyUpdated.iso}>{policyUpdated.label}</time>
        </p>
        <h1 className="tp-editorial-title">{title}</h1>
        <p className="mt-5 max-w-[65ch] text-base leading-7 text-muted">
          {introduction}
        </p>
      </header>
      <div className="grid items-start gap-10 px-[var(--page-gutter)] py-10 md:grid-cols-[minmax(210px,0.7fr)_minmax(0,1.7fr)] md:gap-16 md:py-14">
        <aside className="grid gap-5 md:sticky md:top-28">
          <nav
            aria-label="On this page"
            className="border-l-2 border-line pl-5"
          >
            <p className="mb-3 text-sm font-semibold text-ink">On this page</p>
            {sections.map((section) => (
              <a
                className="block py-2 text-sm text-muted hover:text-brand focus-visible:text-brand"
                key={section.id}
                href={"#" + section.id}
              >
                {section.title}
              </a>
            ))}
          </nav>
          <Link href={related.href} className="tp-text-link">
            {related.label} →
          </Link>
        </aside>
        <article className="grid max-w-[72ch] gap-9 text-base leading-7 text-muted">
          {sections.map((section) => (
            <section
              id={section.id}
              key={section.id}
              className="scroll-mt-28 border-t border-line pt-5"
            >
              <h2 className="mb-3 text-2xl font-semibold tracking-tight text-ink">
                {section.title.includes("EVA") && <><EvaMark size={34} />{" "}</>}{section.title}
              </h2>
              <div className="grid gap-3">{section.content}</div>
            </section>
          ))}
          <CompanyDetails />
          <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
            <a className="tp-text-link" href={contactEmail(title)}>
              {company.email}
            </a>
            <Link className="tp-text-link" href="/contact">
              Contact and support →
            </Link>
          </div>
        </article>
      </div>
    </PublicShell>
  );
}
