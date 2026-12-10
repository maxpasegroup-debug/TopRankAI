"use client";
import Link from "next/link";
import { useState } from "react";
import { chooseDream } from "@/server/actions/studio-dreams";
import { dreamImage } from "@/shared/studio-plan";
import { Icon } from "../Icon";
import { DreamDialog, type DreamAction, type DreamData } from "./DreamDialogs";

export function DreamBoard({
  data,
  initial,
}: {
  data: DreamData;
  initial: DreamAction | null;
}) {
  const { book } = data;
  const [action, setAction] = useState(initial);
  function close() {
    setAction(null);
    if (location.search)
      window.history.replaceState(window.history.state, "", location.pathname);
  }
  return (
    <>
      <div className="studio-dream-grid">
        {book.dreams.map((d) => (
          <article className="studio-dream dream-tile" key={d.code}>
            <img
              loading="lazy"
              decoding="async"
              src={dreamImage(d.exam.category)}
              alt=""
              draggable={false}
            />
            <button
              type="button"
              className="dream-more"
              aria-label={"Manage " + (d.exam.shortName || d.exam.name)}
              onClick={() => setAction({ mode: "manage", code: d.code })}
            >
              <span aria-hidden="true">•••</span>
            </button>
            <div>
              <p className="dream-category">{d.exam.categoryName}</p>
              <h2>{d.title}</h2>
              <p>{d.exam.shortName || d.exam.name}</p>
              <dl>
                <dt>Difficulty</dt>
                <dd>{d.level[0] + d.level.slice(1).toLowerCase()}</dd>
                <dt>Daily papers</dt>
                <dd>
                  {d.target?.papersPerDay ?? d.plan?.preferredPapers ??
                    (d.exam.guideOnly ? "Guide only" : "Set a schedule")}
                </dd>
                {!!(d.date || d.year) && (
                  <>
                    <dt>Target</dt>
                    <dd>{d.date || d.year}</dd>
                  </>
                )}
              </dl>
              {d.exam.guideOnly ? (
                <Link
                  className="studio-action"
                  href={"/app/guides/" + d.exam.code}
                >
                  Read exam guide →
                </Link>
              ) : d.plan ? (
                <form action={chooseDream}>
                  <input type="hidden" name="code" value={d.code} />
                  <input type="hidden" name="to" value="/app/training" />
                  <button className="studio-action">Start training →</button>
                </form>
              ) : (
                <button
                  className="studio-action"
                  onClick={() => setAction({ mode: "plan", code: d.code })}
                >
                  Create my Top Rank Plan →
                </button>
              )}
              {book.active?.code === d.code && (
                <small className="dream-current">
                  <Icon name="check" size={13} />
                  Current dream
                </small>
              )}
            </div>
          </article>
        ))}
        {book.dreams.length < book.options.length && (
          <button
            className="studio-add"
            onClick={() => setAction({ mode: "add" })}
          >
            <Icon name="plus" size={28} />
            <b>Add a dream</b>
            <span>Choose an exam and set your target.</span>
          </button>
        )}
      </div>
      {action && <DreamDialog data={data} initial={action} close={close} />}
    </>
  );
}
