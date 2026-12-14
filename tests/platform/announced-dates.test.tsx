import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { examAnnouncements } from "@/data/exam-announcements";
import { directoryRecords } from "@/data/exam-directory";
import { sittingLabel, upcomingExams, verifiedOn } from "@/server/platform/announced-dates";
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
      expect(link.pathname).not.toMatch(/\.pdf$/i);
      expect(link.hostname).toMatch(/(?:^|\.)(?:gov\.in|nic\.in|ac\.in|icai\.org|snaptest\.org|nid\.edu|xatonline\.in)$/);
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
    const find = (code: string, stage = "") => events.find(e => e.code === code && e.stage.includes(stage))!;
    expect(sittingLabel(find("GATE"))).toBe("6–7, 13–14, 20–21 Feb 2027");
    expect(sittingLabel(find("JEE_MAIN"))).toBe("20–24, 28 Jan 2027");
    expect(sittingLabel(find("JEE_MAIN", "Session 2"))).toBe("2–7 Apr 2027");
    expect(sittingLabel(find("KERALA_PSC", "Fisheries"))).toBe("25 Feb 2027");
    expect(sittingLabel(find("UPSC_CSE", "Main"))).toBe("Starts 20 Aug 2027");
  });

  it("fans out five distinct exams, includes every sitting and links directly to the authority", () => {
    vi.useFakeTimers().setSystemTime(new Date(verifiedOn));
    const home = renderToStaticMarkup(<ExamDates />);
    expect(home.match(/class="dates-card"/g)).toHaveLength(5);
    expect(home.match(/data-position="0"/g)).toHaveLength(1);
    expect(home.match(/<option /g)).toHaveLength(events.length);
    expect(home).not.toContain('href="/');
    expect(home).toContain('href="' + events[0].sourceUrl + '"');
    expect(home).toContain("Fisheries Extension Officer");
    expect(home).toContain("Junior Clerk");
    const guide = renderToStaticMarkup(<GuideDates code="JEE_MAIN" />);
    expect(guide).toContain("20–24, 28 Jan 2027");
    expect(guide).toContain('href="' + events.find(e => e.code === "JEE_MAIN")!.sourceUrl + '"');
    expect(guide).not.toContain("/exam-dates");
  });

  it("hides dates when they are unconfirmed or expired", () => {
    vi.useFakeTimers().setSystemTime(new Date(verifiedOn));
    expect(renderToStaticMarkup(<GuideDates code="NEET" />)).toBe("");
    vi.setSystemTime(new Date("2030-01-01"));
    expect(renderToStaticMarkup(<ExamDates />)).toEqual("");
  });
});
