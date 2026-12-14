import Link from "next/link";
import type { ExamAnnouncement } from "@/data/exam-announcements";
import { calendarMonths, sittingLabel, upcomingExams, verifiedOn } from "@/server/platform/announced-dates";
import { examHref } from "@/shared/exam-directory";
import { CalendarStack } from "./CalendarStack";
import { Icon } from "./Icon";

type Month = ReturnType<typeof calendarMonths>[number];
const checked = new Date(verifiedOn).toLocaleDateString("en-IN", { timeZone: "UTC", dateStyle: "medium" });

function Notice({ event }: { event: ExamAnnouncement }) {
  return (
    <a className="dates-notice" href={event.sourceUrl} target="_blank" rel="noopener noreferrer"
      aria-label={`Official notice for ${event.name}, ${event.stage} (opens in a new tab)`}>
      <span><span className="dates-prefix">Official </span>notice</span>
      <Icon name="arrow-right" size={16} />
    </a>
  );
}

function Dates({ event, full = false }: { event: ExamAnnouncement; full?: boolean }) {
  const { days, month, weekday, year } = sittingLabel(event);
  return (
    <span className="dates-value">
      {event.startOnly && <small>Starts</small>}
      <strong>{days} {month}{full && " " + year}</strong>
      {weekday && !event.startOnly && !full && <small>{weekday}</small>}
    </span>
  );
}

export function GuideDates({ code }: { code: string }) {
  const rows = calendarMonths(upcomingExams().filter(event => event.code === code)).flatMap(month => month.rows);
  if (!rows.length) return null;
  const event = rows[0];
  return (
    <aside className="dates-guide" aria-label="Upcoming exam dates">
      <Icon name="calendar" size={22} />
      <Dates event={event} full />
      <span>{event.stage}</span>
      <Notice event={event} />
      {rows.length > 1 && <Link href={"/exam-dates?q=" + encodeURIComponent(code)}>All dates <Icon name="arrow-right" size={15} /></Link>}
    </aside>
  );
}

function MonthGrid({ month, rows }: { month: Month; rows: ExamAnnouncement[] }) {
  const first = new Date(month.id + "-01");
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const marked = new Set(rows.flatMap(event => event.dates.map(day => Number(day.slice(-2)))));
  return (
    <div className="dates-month">
      <div className="dates-paper">
        <h3>{month.name} <span>{month.year}</span></h3>
        <div className="dates-grid" aria-hidden="true">
          {["Mo","Tu","We","Th","Fr","Sa","Su"].map(day => <b key={day}>{day}</b>)}
          {Array.from({ length: last }, (_, i) => (
            <span key={i} data-exam={marked.has(i + 1) || undefined}
              style={i ? undefined : { gridColumnStart: (first.getUTCDay() + 6) % 7 + 1 }}>
              {i + 1}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function MonthSheet({ month, preview }: { month: Month; preview: boolean }) {
  // Show a variety of exams when a commission has many posts in one month.
  const rows = preview
    ? month.rows.filter((row, index, all) => all.findIndex(item => item.code === row.code) === index).slice(0, 4)
    : month.rows;
  return (
    <div className="dates-leaf">
      <article className="dates-sheet" aria-label={month.name + " " + month.year}>
        <MonthGrid month={month} rows={rows} />
        <div className="dates-agenda">
          <ul>
            {rows.map(event => (
              <li key={event.code + event.stage}>
                <Dates event={event} />
                <Link className="dates-exam" prefetch={false} href={examHref(event.code)}>
                  <strong>{event.name}</strong>
                  <span>{event.stage}</span>
                </Link>
                <Notice event={event} />
              </li>
            ))}
          </ul>
          {month.rows.length > rows.length && (
            <Link href={"/exam-dates?month=" + month.id} className="dates-more">
              All {month.name} dates <Icon name="arrow-right" size={16} />
            </Link>
          )}
        </div>
      </article>
    </div>
  );
}

export function ExamDates({ preview = false, search = "", month = "" }: {
  preview?: boolean; search?: string; month?: string;
}) {
  const events = upcomingExams();
  const months = calendarMonths(events);
  const active = months.some(item => item.id === month) ? month : "";
  const visible = preview ? months.slice(0, 3) :
    calendarMonths(events, search).filter(item => !active || item.id === active);
  const Heading = preview ? "h2" : "h1";
  if (preview && !months.length) return null;

  return (
    <section id="exam-dates" className="dates-section page-pad" aria-labelledby="dates-title">
      <div className="dates-heading">
        <div data-reveal>
          <span className="folio-label"><Icon name="calendar" size={16} /> Exam calendar</span>
          <Heading id="dates-title">Official exam dates</Heading>
          <p>Checked on <time dateTime={verifiedOn}>{checked}</time>. Open the official notice for your paper and session.</p>
        </div>
        {preview && <Link className="tp-btn" href="/exam-dates">All exam dates <Icon name="arrow-right" size={17} /></Link>}
      </div>
      {!preview && months.length > 0 && (
        <form action="/exam-dates" role="search" className="dates-search" key={search + ":" + active}>
          <label><Icon name="search" size={18} /><input type="search" name="q" aria-label="Exam name or post"
            placeholder="Search by exam or post" maxLength={80} defaultValue={search} /></label>
          <select name="month" aria-label="Exam month" className="tp-select" defaultValue={active}>
            <option value="">All months</option>
            {months.map(m => <option value={m.id} key={m.id}>{m.name} {m.year}</option>)}
          </select>
          <button className="tp-btn" type="submit">Find dates</button>
          {(active || search) && <Link className="tp-btn tp-btn-ghost" href="/exam-dates">Clear filters</Link>}
        </form>
      )}
      {visible.length ? (
        <CalendarStack>
          {visible.map(m => <MonthSheet key={m.id} month={m} preview={preview} />)}
        </CalendarStack>
      ) : (
        <div className="tp-empty">
          <h3>{months.length ? "No matching dates" : "No upcoming dates to show yet"}</h3>
          <p>We list dates once we’ve checked the exam authority’s announcement.</p>
          <Link className="tp-btn tp-btn-soft" href="/exams">Explore exams</Link>
        </div>
      )}
    </section>
  );
}
