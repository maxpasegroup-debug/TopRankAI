import { WorkspaceLink as Link } from "./WorkspaceLink";
import { Icon } from "../Icon";
import { EVA } from "@/components/eva/eva-companion";
import { DreamSwitcher } from "./DreamSwitcher";
import type { getDreamBook } from "@/server/platform/studio-dreams";
export type Book = Awaited<ReturnType<typeof getDreamBook>>;
export function StudioHero({
  title,
  accent,
  description,
  art,
  children,
}: {
  title: string;
  accent?: string;
  description: string;
  art?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="studio-hero">
      {art && (
        <img
          src={"/brand/studio-art/" + art + ".svg"}
          alt=""
          draggable={false}
        />
      )}
      <div>
        <h1>
          {title} {accent && <em>{accent}</em>}
        </h1>
        <p>{description}</p>
        {children}
      </div>
    </header>
  );
}
export function GoalPicker({ book }: { book: Book; to?: string }) {
  if (!book.active) return null;
  return <div className="dream-picker">{book.dreams.length === 1
    ? <span className="dream-picker-name">{book.active.exam.shortName || book.active.exam.name}</span>
    : <DreamSwitcher value={book.active.code} options={book.dreams.map(d => ({ value: d.code, label: d.exam.shortName || d.exam.name }))} />}
  </div>;
}
export function StudioLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link className="tp-btn" href={href}>
      {children}
      <Icon name="arrow-right" size={16} />
    </Link>
  );
}
export function EvaInsight({ children }: { children: React.ReactNode }) {
  return (
    <aside className="studio-insight">
      <EVA compact state="encouraging" />
      <div>
        <h2>EVA insight</h2>
        <p>{children}</p>
      </div>
    </aside>
  );
}
