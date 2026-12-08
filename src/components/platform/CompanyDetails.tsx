import { company } from "@/shared/company";

export function CompanyDetails() {
  return (
    <section
      aria-label="Company details"
      className="rounded-3xl border border-line bg-surface p-6 sm:p-8"
    >
      <h2 className="mb-3 text-xs font-bold uppercase tracking-widest text-brand">
        Company details
      </h2>
      <p className="mb-6 text-xl font-semibold leading-tight text-ink">
        {company.name}
      </p>
      <h3 className="text-sm font-semibold text-ink">Mailing address</h3>
      <address className="mt-2 text-sm leading-7 text-muted not-italic">
        {company.mailingAddress.map((line) => (
          <span key={line} className="block">
            {line}
          </span>
        ))}
      </address>
      <dl className="mt-6 grid gap-3 border-t border-line pt-5 text-sm">
        <div>
          <dt className="text-muted">Corporate Identity Number (CIN)</dt>
          <dd className="mt-1 font-semibold text-ink">{company.cin}</dd>
        </div>
        <div>
          <dt className="text-muted">Incorporated</dt>
          <dd className="mt-1 font-semibold text-ink">
            <time dateTime="2026-10-22">{company.incorporated}</time>
          </dd>
        </div>
      </dl>
    </section>
  );
}
