"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { resumeDreamLearning } from "@/server/actions/exam-day";
import { toast } from "../AppToaster";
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
  const [resuming, startResume]=useTransition();
  function resume(code:string) {
    startResume(async()=>{
      try {
        const result=await resumeDreamLearning(code);
        if (result.ok) toast.success(result.message); else toast.error(result.message);
      } catch {toast.error("Couldn’t resume your dream. Please try again.");}
    });
  }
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
              <div className="dream-card-meta">
                {book.active?.code === d.code && <small className="dream-current">
                  <Icon name="check" size={13} />Current dream
                </small>}
                <p className="dream-category">{d.exam.categoryName}</p>
              </div>
              <h2>{d.title}</h2>
              <p>{d.exam.shortName || d.exam.name}</p>
              <dl>
                <dt>Difficulty</dt>
                <dd>{d.level[0] + d.level.slice(1).toLowerCase()}</dd>
                <dt>Daily papers</dt>
                <dd>
                  {d.waitingForResult ? "Paused until your result" : d.target?.papersPerDay ?? d.plan?.preferredPapers ??
                    (d.exam.guideOnly ? "Guide only" : "Set a schedule")}
                </dd>
                {(d.target || d.plan?.preferredStartMinutes != null) && <>
                  <dt>Daily start</dt>
                  <dd>{new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format((d.target?.dailyStartMinutes ?? d.plan?.preferredStartMinutes ?? 480) * 60000)} IST</dd>
                </>}
                <dt>Target date</dt>
                <dd>{d.date ? <time dateTime={d.date}>{new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(d.date))}</time> : <button className="tp-text-link" onClick={()=>setAction({mode:"edit",code:d.code})}>Choose a date</button>}</dd>
              </dl>
              <div className="dream-card-actions">
                <Link className="world-link" href={"/app/assessment?dream="+encodeURIComponent(d.code)}>My assessment</Link>
                {d.waitingForResult ? <button className="studio-action" disabled={resuming} onClick={()=>resume(d.code)}>Resume learning</button> : d.exam.guideOnly ? null : d.plan ? (
                  <form action={chooseDream}>
                    <input type="hidden" name="code" value={d.code} />
                    <input type="hidden" name="to" value="/app/training" />
                    <button className="studio-action">Start training</button>
                  </form>
                ) : (
                  <button
                    className="studio-action"
                    onClick={() => setAction({ mode: "plan", code: d.code })}
                  >
                    Create my Top Rank Plan
                  </button>
                )}
              </div>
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
