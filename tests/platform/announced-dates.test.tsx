import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { examAnnouncements } from "@/data/exam-announcements";
import { directoryRecords } from "@/data/exam-directory";
import { calendarMonths, sittingLabel, upcomingExams, verifiedOn } from "@/server/platform/announced-dates";
import { ExamDates, GuideDates } from "@/components/platform/ExamDates";

const events = upcomingExams(new Date("2026-12-14T00:00:00Z"));
afterEach(() => vi.useRealTimers());

describe("announced exam days", () => {
  it("publishes only sourced dates belonging to real exam guides", () => {
    const codes = new Set(directoryRecords.map(record => record.code));
    const seen = new Set();
    for (const event of examAnnouncements) {
      expect(codes.has(event.code)).toBe(true);
      const link = new URL(event.sourceUrl);
      expect(link.protocol).toBe("https:");
      expect(link.hostname).toMatch(/(?:^|\.)(?:gov\.in|ac\.in|icai\.org|snaptest\.org|nid\.edu|xatonline\.in)$/);
      expect(event.dates.length).toBeGreaterThan(0);
      expect(event.dates).toEqual([...new Set(event.dates)].sort());
      for (const date of event.dates) {
        expect(new Date(date).toISOString().slice(0, 10)).toEqual(date);
        expect(date >= verifiedOn).toBe(true);
        const key = [event.code, event.stage, date].join("/");
        expect(seen.has(key)).toBe(false);
        seen.add(key);
      }
    }
  });

  it("removes individual past sittings at midnight in India and reorders by the next sitting", () => {
    const days = (stamp: string) => upcomingExams(new Date(stamp)).find(e => e.code === "UGC_NET")?.dates;
    expect(days("2026-12-18T18:29:59Z")).toEqual(["2026-12-18", "2026-12-21"]);
    expect(days("2026-12-18T18:30:00Z")).toEqual(["2026-12-21"]);
    expect(days("2026-12-21T18:30:00Z")).toBeUndefined();
    expect(upcomingExams(new Date("2026-12-20T00:00:00Z"))[0].code).toBe("NID_DAT");
  });

  it("distinguishes split sessions, revised PSC dates and start-only notices", () => {
    const find = (query: string) => calendarMonths(events, query)[0].rows[0];
    expect(sittingLabel(find("GATE")).days).toBe("6–7, 13–14, 20–21");
    expect(sittingLabel(find("JEE main")).days).toBe("20–24, 28");
    expect(find("JEE main session 2").dates.slice(-1)).toEqual(["2027-04-07"]);
    expect(find("Kerala PSC Fisheries").dates).toEqual(["2027-02-25"]);
    expect(find("UPSC CSE Main").startOnly).toBe(true);
  });

  it("limits the homepage, provides source links, and keeps unconfirmed dates out of guides", () => {
    vi.useFakeTimers().setSystemTime(new Date(verifiedOn));
    const home = renderToStaticMarkup(<ExamDates preview />);
    expect(home.match(/class="dates-sheet"/g)).toHaveLength(3);
    expect(home).toContain("/exam-dates?month=2027-01");
    expect(home).toContain("Kerala PSC");
    const filtered = renderToStaticMarkup(<ExamDates search="KERALA_PSC" month="2027-02" />);
    expect(filtered).toContain("Fisheries Extension Officer");
    expect(filtered).not.toContain("Junior Clerk");
    expect(filtered).toContain("after_confirmation_january.pdf");
    expect(renderToStaticMarkup(<GuideDates code="JEE_MAIN" />)).toContain("20–24, 28 Jan 2027");
    expect(renderToStaticMarkup(<GuideDates code="NEET" />)).toBe("");
    vi.setSystemTime(new Date("2030-01-01"));
    expect(renderToStaticMarkup(<ExamDates preview />)).toEqual("");
    expect(renderToStaticMarkup(<ExamDates />)).toContain("No upcoming dates");
  });
});
