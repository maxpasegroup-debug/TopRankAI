import { afterEach, describe, expect, it, vi } from "vitest";
import { scheduleRanking } from "@/server/platform/paper-preparation";
import { pageWindow } from "@/shared/page-window";
import { publishRanking, availableWeeklyPaper } from "@/server/platform/weekly-exam";

const db = vi.hoisted(() => ({
  paperPreparation: { findMany: vi.fn(), createMany: vi.fn(), count:vi.fn() },
  weeklyRankPaper: { findUnique: vi.fn(), count: vi.fn(), createMany: vi.fn() },
}));
vi.mock("server-only", () => ({}));
vi.mock("@/server/db", () => ({ prisma: db }));

describe("scheduled Ranking Test", () => {
  const day = "2026-12-13";
  afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });
  it("queues nine idempotent AI batches starting Sunday at 10 AM IST",async () => {
    vi.useFakeTimers().setSystemTime(new Date("2026-12-13T04:29:59Z"));
    db.weeklyRankPaper.count.mockResolvedValue(0);
    db.paperPreparation.count.mockResolvedValue(0);
    db.paperPreparation.findMany.mockResolvedValue([]);
    await scheduleRanking();
    expect(db.paperPreparation.createMany).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    await scheduleRanking();
    await scheduleRanking();
    const queued = db.paperPreparation.createMany.mock.calls[0][0];
    expect(queued.skipDuplicates).toBe(true);
    expect(queued.data).toHaveLength(9);
    expect(queued.data.map((j:{quantity:number}) => j.quantity)).toEqual([6,6,6,6,6,6,6,6,2]);
    expect(queued.data[0]).toMatchObject({day,kind:"RANKING",opensAt:new Date("2026-12-13T04:30:00Z")});
    expect(db.paperPreparation.createMany.mock.calls[1][0]).toEqual(queued);
    db.weeklyRankPaper.count.mockResolvedValue(1);
    await scheduleRanking();
    expect(db.paperPreparation.createMany).toHaveBeenCalledTimes(2);
  });
  it("rejects early reads and never fills gaps from other exams", async () => {
    vi.useFakeTimers().setSystemTime(new Date("2026-12-13T04:29:59Z"));
    expect(await availableWeeklyPaper(day)).toBeNull();
    expect(await publishRanking(day)).toBe(false);
    expect(db.weeklyRankPaper.findUnique).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    db.paperPreparation.findMany.mockResolvedValue([{ state:"pending", quantity:6, items:[] }]);
    expect(await publishRanking(day)).toBe(false);
    expect(db.weeklyRankPaper.createMany).not.toHaveBeenCalled();
  });
  it("publishes only 50 unique reviewed questions and freezes them once", async () => {
    vi.useFakeTimers().setSystemTime(new Date("2026-12-13T04:31:00Z"));
    const items = Array.from({length:50}, (_,i)=>({id:String(i),text:String(i),correctId:"0",
      choices:Array.from({length:4},(_,j)=>({id:String(j),text:String(j)}))}));
    db.paperPreparation.findMany.mockResolvedValue([{state:"ready",quantity:50,items}]);
    expect(await publishRanking(day)).toBe(true);
    expect(db.weeklyRankPaper.createMany).toHaveBeenCalledWith({data:[{day,questions:items}],skipDuplicates:true});
    items[49] = items[0];
    expect(await publishRanking(day)).toBe(false);
  });
});
describe("compact question navigation", () => {
  it("retains the active and end pages with at most three numbered links", () => {
    for (let count = 1; count <= 50; count++)
      for (let current = 1; current <= count; current++) {
        const pages = pageWindow(current, count);
        expect(pages).toContain(current);
        expect(pages[0]).toBe(1);
        expect(pages.at(-1)).toBe(count);
        expect(
          pages.filter((n) => typeof n === "number").length,
        ).toBeLessThanOrEqual(3);
      }
  });
});
