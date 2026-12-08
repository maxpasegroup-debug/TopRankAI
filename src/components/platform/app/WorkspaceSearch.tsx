"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "../Icon";

export function WorkspaceSearch({
  pages,
}: {
  pages: { href: string; label: string }[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const matches = pages.filter((page) =>
    page.label.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <form
      className="ws-search"
      role="search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
      onSubmit={(e) => {
        e.preventDefault();
        if (matches[0]) {
          setOpen(false);
          setQuery("");
          router.push(matches[0].href);
        }
      }}
    >
      <Icon name="search" size={17} />
      <input
        aria-label="Search workspace pages"
        placeholder="Search workspace"
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
      />
      {open && (
        <div className="ws-results">
          {matches.length ? (
            matches.map((page) => (
              <Link
                key={page.href}
                href={page.href}
                onClick={() => {
                  setQuery("");
                  setOpen(false);
                }}
              >
                {page.label}
                <Icon name="arrow-right" size={14} />
              </Link>
            ))
          ) : (
            <p role="status">No matching workspace pages.</p>
          )}
        </div>
      )}
    </form>
  );
}
