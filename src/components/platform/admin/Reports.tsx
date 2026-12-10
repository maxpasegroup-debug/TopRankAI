import Link from "next/link";
export function Period({ path, days }: { path: string; days: number }) {
  return (
    <nav className="ops-period" aria-label="Reporting period">
      {[7, 30, 90].map((n) => (
        <Link
          aria-current={n === days ? "page" : undefined}
          key={n}
          href={path + "?days=" + n}
        >
          {n} days
        </Link>
      ))}
    </nav>
  );
}
export function Metric({
  label,
  value,
  note,
}: {
  label: string;
  value: string | number;
  note?: string;
}) {
  return (
    <div className="ops-metric">
      <span>{label}</span>
      <strong>{value}</strong>
      {note && <small>{note}</small>}
    </div>
  );
}
export function Pager({
  page,
  count,
  size,
  href,
}: {
  page: number;
  count: number;
  size: number;
  href: (n: number) => string;
}) {
  const last = Math.max(1, Math.ceil(count / size));
  if (last <= 1) return null;
  return (
    <nav className="ops-pages" aria-label="Result pages">
      {page > 1 && <Link href={href(page - 1)}>← Previous</Link>}
      <span>
        Page {page} of {last}
      </span>
      {page < last && <Link href={href(page + 1)}>Next →</Link>}
    </nav>
  );
}
export function pageNumber(s: string | undefined) {
  return Math.max(1, Math.min(100000, Math.floor(Number(s) || 1)));
}
