"use client";

import { useRef, useState } from "react";
import { Icon, type IconName } from "../Icon";

type Badge = { code: string; icon: string; title: string; description: string; earnedAt: string | null; proOnly: boolean; progress?: string };
const icons = new Set(["pulse", "flag", "calendar", "medal", "flame", "target", "check", "star", "crown", "spark", "trophy"]);
function Emblem({ badge }: { badge: Badge }) {
  return <span className="badge-emblem" aria-hidden="true"><Icon name={icons.has(badge.icon) ? badge.icon as IconName : "medal"} size={30} /></span>;
}

export function BadgeCollection({ title, items }: { title: string; items: Badge[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState<Badge | null>(null);
  return <section className="badge-collection">
    <h2>{title}</h2>
    <div className="badge-shelf">
      {items.map(b => <button key={b.code} className="badge-tile" data-earned={!!b.earnedAt} data-pro={b.proOnly}
        aria-haspopup="dialog" onClick={() => { setActive(b); dialog.current?.showModal(); }}>
        <span className="badge-art" aria-hidden="true">
          <Emblem badge={b} />
          {!b.earnedAt && <span className="badge-lock"><Icon name="lock" size={21} /></span>}
        </span>
        <strong>{b.title}</strong>
        <span>{b.earnedAt && <Icon name="check" size={14} />}{b.earnedAt ? "Earned" : "Locked"}{b.proOnly && " · Pro"}</span>
      </button>)}
    </div>
    <dialog className="badge-popup" ref={dialog} aria-labelledby={title.replace(/ /g, "-") + "-badge"}
      onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
      {active && <div data-earned={!!active.earnedAt} data-pro={active.proOnly}>
        <Emblem badge={active} />
        <h2 id={title.replace(/ /g, "-") + "-badge"}>{active.title}</h2>
        <p>{active.description}</p>
        {active.earnedAt ? <strong>Earned <time dateTime={active.earnedAt}>{new Date(active.earnedAt).toLocaleString("en-IN", {
          day:"numeric", month:"short", year:"numeric", hour:"numeric", minute:"2-digit", timeZone:"Asia/Kolkata",
        })} IST</time></strong> : <>
          <strong>Locked{active.proOnly && " · Requires Pro"}</strong>
          {active.progress && <p>{active.progress}</p>}
        </>}
        <button className="studio-action" type="button" onClick={() => dialog.current?.close()}>Close</button>
      </div>}
    </dialog>
  </section>;
}
