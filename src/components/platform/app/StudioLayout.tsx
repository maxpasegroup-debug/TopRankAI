import Link from "next/link";
import { Icon } from "../Icon";
import { EVA } from "@/components/eva/eva-companion";
import { chooseDream } from "@/server/actions/studio-dreams";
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
          src={"/brand/workspace/" + art + ".webp"}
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
export function GoalPicker({ book, to }: { book: Book; to: string }) {
  if (book.dreams.length < 2) return null;
  return (
    <form action={chooseDream} className="studio-switch">
      <input type="hidden" name="to" value={to} />
      <label>
        Current dream{" "}
        <select name="code" defaultValue={book.active?.code}>
          {book.dreams.map((d) => (
            <option key={d.code} value={d.code}>
              {d.exam.shortName || d.exam.name}
            </option>
          ))}
        </select>
      </label>
      <button>Switch</button>
    </form>
  );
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
