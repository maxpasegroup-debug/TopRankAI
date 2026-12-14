import { sittingLabel, upcomingExams } from "@/server/platform/announced-dates";
import { CalendarStack } from "./CalendarStack";
import { Icon } from "./Icon";

export function GuideDates({ code }: { code: string }) {
  const event = upcomingExams().find(item => item.code === code);
  if (!event) return null;
  return (
    <a className="dates-guide" href={event.sourceUrl} target="_blank" rel="noopener noreferrer">
      <Icon name="calendar" size={22} />
      <strong>{sittingLabel(event)}</strong>
      <span>{event.stage}</span>
      <span className="dates-guide-cta">Official notice <Icon name="arrow-right" size={16} /></span>
      <span className="tp-sr">(opens in a new tab)</span>
    </a>
  );
}

export function ExamDates() {
  const events = upcomingExams();
  if (!events.length) return null;

  // Give different exams the first few turns, even during a busy recruitment week.
  const featured = new Map<string, typeof events[number]>();
  for (const event of events) {
    if (!featured.has(event.code)) featured.set(event.code, event);
    if (featured.size === 5) break;
  }
  const cards = [...featured.values(), ...events.filter(event => featured.get(event.code) !== event)]
    .map(event => ({ name: event.name, stage: event.stage, date: sittingLabel(event), url: event.sourceUrl }));
  return <CalendarStack cards={cards} />;
}
